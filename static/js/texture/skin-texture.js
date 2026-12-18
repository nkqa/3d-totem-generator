/**
 * 皮肤展开图 → 图腾贴图的裁切映射
 * 从 app.js 拆出：沿用原版 src/script/main.js 的裁切算法（保证导出结果一致）。
 */
'use strict';

/**
 * dataURL → 字节数组（用于按内容判断文件头，而非扩展名/MIME）。
 * 参考 minecraft-skin-pack-creator 的 PNG 魔数检测。
 */
export const dataUrlToBytes = (dataUrl) => {
    const comma = dataUrl.indexOf(',');
    const meta = dataUrl.slice(5, comma).toLowerCase();
    const body = dataUrl.slice(comma + 1);
    const binary = /;base64/i.test(meta) ? atob(body) : decodeURIComponent(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
};

/** PNG 文件头魔数：89 50 4E 47 */
export const isPngBytes = (bytes) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;

/** 判断 dataURL 的真实内容是否为 PNG（按魔数，不看扩展名或 MIME） */
export const isPngDataUrl = (dataUrl) => {
    try { return typeof dataUrl === 'string' && dataUrl.startsWith('data:') && isPngBytes(dataUrlToBytes(dataUrl)); }
    catch { return false; }
};

/** 解码图片：Safari 14.1 无 createImageBitmap 时回退 <img> blob URL */
export const decodeImage = (blob) => {
    if (typeof createImageBitmap === 'function') return createImageBitmap(blob);
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image decode failed')); };
        img.src = url;
    });
};

/**
 * 任意图片 dataURL 重编码为 PNG：canvas 原尺寸绘制，保留透明通道。
 * 参考 minecraft-skin-pack-creator index.html 的 toPngBytes。
 */
export const ensurePngDataUrl = async (dataUrl) => {
    if (isPngDataUrl(dataUrl)) return dataUrl;
    const blob = await (await fetch(dataUrl)).blob();
    const bitmap = await decodeImage(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    if (typeof bitmap.close === 'function') bitmap.close();
    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(pngBlob);
    });
};

/**
 * 把任意正方形的像素数据按最近邻缩放成 64×64 基准。
 * 图腾模型和物品图标都按 64 皮肤（16×16 图腾贴图）设计，
 * 更大的皮肤若走 128 基准会生成 32×32 贴图，但模型 UV 只取 16×16，
 * 导致图腾缩在左上角，因此这里统一归一到 64。
 * @param {Uint8ClampedArray|Array} imageData RGBA 像素
 * @param {number} sourceSize 原图边长
 * @returns {{data: Array, size: number}}
 */
export const normalizeSkinImageData = (imageData, sourceSize) => {
    const targetSize = 64;
    if (sourceSize === targetSize) return { data: Array.from(imageData), size: targetSize };

    const output = Array.from({ length: targetSize * targetSize * 4 }, () => 0);
    for (let y = 0; y < targetSize; y++) {
        const sourceY = Math.min(sourceSize - 1, Math.floor(y * sourceSize / targetSize));
        for (let x = 0; x < targetSize; x++) {
            const sourceX = Math.min(sourceSize - 1, Math.floor(x * sourceSize / targetSize));
            const sourceIndex = (sourceY * sourceSize + sourceX) * 4;
            const targetIndex = (y * targetSize + x) * 4;
            for (let channel = 0; channel < 4; channel++) output[targetIndex + channel] = imageData[sourceIndex + channel];
        }
    }
    return { data: output, size: targetSize };
};

/**
 * 检测粗/细手臂：遍历右臂 8×12 与左臂 8×12 区域，存在全透明像素即细手臂。
 * @param {Uint8ClampedArray|Array} imageData 归一化后的 RGBA 像素
 * @param {number} size 归一化边长（64 或 128）
 */
export const detectSmallHand = (imageData, size) => {
    const factor = size / 64;
    let isSmallHand = false;
    for (let i = 0; i < 48 * factor; i++) {
        const isSecond = Math.floor(i / (2 * factor)) > (12 * factor - 1),
            [x, y] = [i % (2 * factor), Math.floor(i / (2 * factor)) - isSecond * (12 * factor)];
        if (isSmallHand = isSmallHand || (imageData[(((isSecond ? (20 * factor) : (52 * factor)) + y) * size + (isSecond ? (54 * factor) : (46 * factor)) + x) * 4 + 3] === 0)) break;
    }
    return isSmallHand;
};

/** 生成 size 大小的坐标网格，起点 startPos */
export const getPositionArray = (size = [1, 1], startPos = [0, 0]) =>
    Array.from({ length: size[1] }, (v, _) => Array.from({ length: size[0] }, (v, i) => [startPos[0] + i, startPos[1] + _]))
        .reduce((p, c) => [...p, ...c], []);

/** 把多组 [尺寸, 起点] 展平为一维坐标数组 */
export const getArrayOfPositon = (pos = [[], []]) =>
    Array.from(pos, (v, k) => getPositionArray(v[0], v[1])).reduce((p, c) => [...p, ...c], []);

/** 按像素复制（alpha 为 0 的像素跳过） */
export const pasteImagePixel = (editImageArray, copyImageArray, editImgWidth, imgWidth, position = [[0, 0]], drawPosition = [[0, 0]]) => {
    position.forEach((pos, index) => {
        const [r, g, b, a] = ImageHandle.getPixel(copyImageArray, pos[1] * imgWidth + pos[0]);
        if (a !== 0) {
            let px = drawPosition[index][1] * editImgWidth + drawPosition[index][0];
            editImageArray[px * 4] = r;
            editImageArray[px * 4 + 1] = g;
            editImageArray[px * 4 + 2] = b;
            editImageArray[px * 4 + 3] = a;
        }
    });
    return editImageArray;
};

/**
 * 依据皮肤像素重建 16×16（64 皮肤）或 32×32（128 皮肤）图腾贴图
 * 注意 1：ImageHandle.dataToImage 是回调式 API，返回值恒为 undefined，
 *         必须用 Promise 包装，否则会把 "undefined" 当 base64 用。
 * 注意 2：pasteImagePixel 的第 4 参 imgWidth 是源图像素数据的行 stride，
 *         128×128 皮肤必须传 128；且源坐标表以 64 皮肤为基准，
 *         128 皮肤需整体乘 2，否则会读到错误的像素块。
 * 注意 3：细/粗手臂使用完全相同的映射表。粗手臂模型 UV 覆盖的图腾格是细手臂的
 *         子集，细手臂多出的格只有右/左手 #1 的 north 面残留，本来就不写入，
 *         因此不需要按手臂类型做坐标偏移（早期版本对 x>=9 右移 1 像素，会在
 *         贴图正中间撕出一道空缝，导致手持材质裂开）。
 * @param {Uint8Array|Array} imageData 皮肤展开图像素数据
 * @param {boolean} isSize64 是否为 64×64 皮肤
 * @param {boolean} smallHand true=细手臂（slim）；保留参数以兼容调用方，不影响贴图映射
 * @returns {Promise<string>} 图腾贴图 base64（不含 data: 前缀）
 */
export const buildTotemTexture = (imageData, isSize64, smallHand) => {
    const editWidth = isSize64 ? 16 : 32;
    // 128×128 皮肤与 64×64 皮肤的坐标是 2 倍关系
    const scale = isSize64 ? 1 : 2;
    const srcWidth = 64 * scale;
    const editArray = pasteImagePixel(
        Array.from({ length: editWidth ** 2 * 4 }, () => 0),
        imageData,
        editWidth,
        srcWidth,
        getArrayOfPositon([
                [[6, 1], [9, 8]],
                [[8, 7], [8, 9]],
                [[3, 4], [20, 50]],
                [[3, 4], [5, 18]],
                [[2, 1], [20, 63]],
                [[2, 1], [6, 31]],
                [[3, 2], [40, 20]],
                [[3, 2], [39, 52]],
                [[2, 1], [40, 31]],
                [[2, 1], [40, 62]],

                [[8, 7], [40, 10]],
                [[6, 2], [41, 9]],
                [[8, 2], [20, 21]],
                [[8, 2], [20, 39]],
                [[8, 2], [20, 29]]
            ]).map(([x, y]) => [x * scale, y * scale]),
            [
                ...getArrayOfPositon([
                    [[6, 1], [5, 1]],
                    [[8, 7], [4, 2]],
                    [[3, 4], [8, 11]],
                    [[3, 4], [5, 11]],
                    [[2, 1], [8, 15]],
                    [[2, 1], [6, 15]]
                ]),
                [3, 8], [3, 9], [3, 10], [2, 8], [2, 9], [2, 10],
                [12, 10], [12, 9], [12, 8], [13, 10], [13, 9], [13, 8],
                [1, 8], [1, 9], [14, 9], [14, 8],

                ...getArrayOfPositon([
                [[8, 7], [4, 3]],
                [[6, 2], [5, 1]],
                [[8, 2], [4, 9]],
                [[8, 2], [4, 9]],
                [[8, 2], [4, 11]]
            ])
        ]
    );
    return new Promise((resolve) => {
        ImageHandle.dataToImage(editArray, { width: editWidth, height: editWidth }, (base64) => resolve(base64));
    });
};
