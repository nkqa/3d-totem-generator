"use strict";
/** dataURL → 字节数组（按内容判断文件头，而非扩展名/MIME） */
const dataUrlToBytes = (dataUrl) => {
    const comma = dataUrl.indexOf(',');
    const meta = dataUrl.slice(5, comma).toLowerCase();
    const body = dataUrl.slice(comma + 1);
    const binary = /;base64/i.test(meta) ? atob(body) : decodeURIComponent(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
};
/** PNG 文件头魔数：89 50 4E 47 */
const isPngBytes = (bytes) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
/** 判断 dataURL 真实内容是否为 PNG */
const isPngDataUrl = (dataUrl) => {
    try { return typeof dataUrl === 'string' && dataUrl.startsWith('data:') && isPngBytes(dataUrlToBytes(dataUrl)); }
    catch { return false; }
};
/** 解码图片：Safari 14.1 无 createImageBitmap 时回退 <img> blob URL */
const decodeImage = (blob) => {
    if (typeof createImageBitmap === 'function') return createImageBitmap(blob);
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image decode failed')); };
        img.src = url;
    });
};
/** 任意图片 dataURL 重编码为 PNG（canvas 原尺寸 + 透明通道保留） */
const ensurePngDataUrl = async (dataUrl) => {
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
 * 图腾模型 UV 按 16×16 图腾贴图设计，大皮肤走 128 基准会缩到左上角，
 * 因此所有尺寸统一归一到 64。
 */
const normalizeSkinImageData = (imageData, sourceSize) => {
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
 * @typedef {import('../../libarries/quickElement')}
 * @typedef {import('../../libarries/jszip_object')}
 * @typedef {import('../../libarries/multiFetch')}
 * @typedef {import('../../libarries/XML')}
 */

{
    PageDisplay.setTitle('《我的世界》 3D 图腾生成').setIcon('/favicon.ico').setGraph({ facebook: { title: '《我的世界》3D 图腾生成', type: 'website', description: 'Creating your own totem resource pack with player skin or picture in Minecraft', image: 'https://i.imgur.com/oGv0nbN.jpeg', url: 'https://www.mcneko.com/tools/3dtotem' }, twitter: { card: 'summary_large_image', title: '《我的世界》3D 图腾生成', description: 'Creating your own totem resource pack with player skin or picture in Minecraft', image: 'https://i.imgur.com/oGv0nbN.jpeg', url: 'https://www.mcneko.com/tools/3dtotem' } }).importCSS('./src/style/main.css')
}

const skinOptions = {
    isJava: false,
    packname: 'Pack name...'
};
const skinData = {};

new CreateNode(GetElement.id('packName')).setEvent({
    input: (e) => skinOptions.packname = (e.target.value === '') ? 'Pack name...' : e.target.value
})

const skinEditor = Dialog.setup(GetElement.id('skinEditorDialog'),
0.5,
(node, data) => {
    data.onShowDialog = true;
    skinEditor.onCloseCallback = data;
    node.getChild('title', (c) => c.setText(`Light Totem Editor - ${data.name}`));
    node.setAnimate([
        {
            css: {
                opacity: 0,
                transition: '0.5s'
            }
        },
        {
            css: { 
                opacity: 1
            }
        }
    ])
    new CreateNode(GetElement.id('skinEditorDialog')).setAnimate([
        {
            css: {
                top: '60%',
                transition: '0.5s'
            }
        },
        {
            css: {
                top: '50%'
            }
        }
    ]);

    new CreateNode(GetElement.id('editorImage')).setAttribute({
        src: data.data
    })

    const renderer = new CreateNode(GetElement.id('rendererElement')).
        setCSS({
            height: '100%',
            transform: 'translateX(-50%)translateY(-50%)'
        })
    const pxSelect = GetElement.id('imagePixelSelected');
    const hoverPixel = new CreateNode(GetElement.id('pixelHover')).setCSS({
        display: 'none',
        width: `calc(${(1 / data.skinSize) * 100}% - 2px)`,
        height: `calc(${(1 / data.skinSize) * 100}% - 2px)`
    })
    
    let zoom = 100,
        isDragging = false,
        rendererWidth = 0,
        rendererHeight = 0,
        offsetCurrent = {
            x: 0,
            y: 0
        },
        isDraw = false;

    const drawLight = (x, y, width, height, index, requireDraw = false) => {
        if (!data.lightPixel[`${index}`] || requireDraw) {
            data.lightPixel[`${index}`] = 1;
            new CreateNode('div').setCSS({
                pointerEvents: 'none',
                backgroundColor: 'rgba(0, 255, 255, 0.5)',
                position: 'absolute',
                width: `${width}%`,
                height: `${height}%`,
                left: `${x}%`,
                top: `${y}%`
            }).addToNode(pxSelect).setAttribute({ index, name: 'lightPixel' });
        }
    }
    
    for (const index of Object.keys(data.lightPixel).map(v => Number(v))) {
        const [x, y] = [index % data.skinSize, Math.floor(index / data.skinSize)],
            percentSizeX = (x / data.skinSize) * 100,
            percentSizeY = (y / data.skinSize) * 100;
        drawLight(percentSizeX, percentSizeY, (1 / data.skinSize) * 100, (1 / data.skinSize) * 100, index, true);
    };

    new CreateNode(pxSelect).setEvent({
        mousemove: e => {
            if (!data.onShowDialog) return;
            const { width, height } = pxSelect.getBoundingClientRect(),
                [x, y] = [Math.floor((e.offsetX / width) * data.skinSize), Math.floor((e.offsetY / height) * data.skinSize)],
                percentSizeX = (x / data.skinSize) * 100,
                percentSizeY = (y / data.skinSize) * 100;

            hoverPixel.setCSS({
                display: '',
                left: `${percentSizeX}%`,
                top: `${percentSizeY}%`
            });

            if (isDraw) {
                drawLight(percentSizeX, percentSizeY, (1 / data.skinSize) * 100, (1 / data.skinSize) * 100, x + y * data.skinSize);
            }
        },
        mousedown: e => {
            if (!data.onShowDialog) return;
            if (e.button === 0) {
                const { width, height } = pxSelect.getBoundingClientRect(),
                    [x, y] = [Math.floor((e.offsetX / width) * data.skinSize), Math.floor((e.offsetY / height) * data.skinSize)],
                    percentSizeX = (x / data.skinSize) * 100,
                    percentSizeY = (y / data.skinSize) * 100;

                drawLight(percentSizeX, percentSizeY, (1 / data.skinSize) * 100, (1 / data.skinSize) * 100, x + y * data.skinSize);
                isDraw = true
            };
        },
        mouseup: e => {
            if (!data.onShowDialog) return;
            if (e.button === 0) isDraw = false;
        },
        mouseleave: e => {
            if (!data.onShowDialog) return;
            isDraw = false;
        }
    })
    
    let isFirstTick = false;
    const editor = new CreateNode(GetElement.id('editor')).setEvent({
        contextmenu: e => {
            e.preventDefault();
        },
        mousedown: e => {
            if (!data.onShowDialog) return;
            if (e.button === 2) {
                editor.setCSS({
                    cursor: 'grabbing'
                });
                renderer.setCSS({
                    pointerEvents: 'none'
                });
                isDragging = true;
            };
            isFirstTick = true;
        },
        mouseup: e => {
            if (!data.onShowDialog) return;
            if (e.button === 2) {
                editor.setCSS({
                    cursor: 'default'
                });
                renderer.setCSS({
                    pointerEvents: 'auto'
                });
                isDragging = false;
            }
        },
        mousemove: e => {
            if (!data.onShowDialog) return;
            const [deltaX, deltaY] = [ offsetCurrent.x - e.offsetX, offsetCurrent.y - e.offsetY ]
            offsetCurrent = { x: typeof e.offsetX === 'number' ? e.offsetX : offsetCurrent.x, y: typeof e.offsetY === 'number' ? e.offsetY : offsetCurrent.y };
            if (isDragging && !isFirstTick) {
                renderer.setCSS({
                    transform: `translateX(calc(-50% + ${rendererWidth -= deltaX}px))translateY(calc(-50% + ${rendererHeight -= deltaY}px))`
                })
            }
            isFirstTick = false;
        },
        mouseleave: () => {
            if (!data.onShowDialog) return;
            editor.setCSS({
                cursor: 'default'
            });
            renderer.setCSS({
                pointerEvents: 'auto'
            });
            isDragging = false;
        },
        wheel: e => {
            if (!data.onShowDialog) return;
            if (e.ctrlKey) {
                e.preventDefault();
                hoverPixel.setCSS({
                    display: 'none'
                });
                renderer.setCSS({
                    height: `${zoom -= (e.deltaY / 10) + ((e.deltaY / 100) * (zoom / 20))}%`
                });
            }
        }
    });

    node.setEvent({
        contextmenu: e => e.preventDefault()
    });
},
(node, data) => {
    node.setAnimate([
        {
            css: {
                opacity: 0
            }
        }
    ])
    new CreateNode(GetElement.id('skinEditorDialog')).setAnimate([
        {
            duration: 500,
            css: {
                top: '60%'
            }
        }
    ], () => {
        skinEditor.hideDialog();
        Array.from(GetElement.name('lightPixel')).forEach(v => v.remove());
    });
    data.onShowDialog = false;
});
skinEditor.autoHideDialogOnClose = false;

Array.from(GetElement.class("dropdown-toggle")).forEach(node => {
    node.onclick = () => {
        ElementClass.toggle(node.parentNode, 'dropdown-active');
    }
})

const updateSkinCounter = () => {
    const skinAmount = Object.keys(skinData).length;
    GetElement.id('skinCounter').innerText = (skinAmount === 1) ? `1张皮肤展开图已被上传！` : `${skinAmount}张皮肤展开图已被上传！`
}

const addSkin = (data, texture, name, isSmallHand, isSize64, skinID = Array.from({length: 15}, () => Math.floor(Math.random() * 15).toString(15)).join('')) => {
    skinData[skinID] = { name: name, data: data, texture: texture, smallHand: isSmallHand, skinSize: isSize64, onShowDialog: false, lightPixel: {} };
    updateSkinCounter();

    const skinElement = new CreateNode('div').insertToNode(GetElement.id('skin-items-container'), 0)
    .setAttribute({ class: 'skin-items', skinID })
    .addHTML(/*html*/`
    <img id="skinPreview" draggable="false" src="${data}">
    <input id="skinName" value="${name}" type="text" class="skinName" placeholder="Your skin name">
    <button class="editTotemLightning squareButton" id="skinEditor" style="display: none;">
        <img src="./src/texture/pen.png">
    </button>
    <div class="skin-option-section">
        <button id="big_hand" class="skinTypeButton skinTypeButtonActive">粗手臂</button>
        <button id="small_hand" class="skinTypeButton">细手臂</button>
        <button id="remove" class="removeTotem squareButton">
            <img class="empty" src="./src/texture/is_empty.ico">
            <img class="bocchi" src="./src/texture/is_has_trash.ico">
        </button>
    </div>
    `).getChild('remove', _ => _.setEvent({
        click: () => {
            delete skinData[skinID]; updateSkinCounter();
            skinElement.setAnimate([
                { duration: 150, css: { opacity: 0, left: -'100%' }},
                { duration: 250, css: { height: '0px', padding: '0px', marginBottom: '0px' } }
            ], n => n.release());
        }
    })).setAnimate([
        { duration: 10, css: { overflow: 'hidden', padding: '0px', transition: '0.3s', height: '0px', opacity: 0 } },
        { duration: 250, css: { height: '90px', padding: '', margin: '' }},
        { duration: 250, css: { opacity: 1 }}
    ]);
    ElementToggle.createRatio([
        GetElement.id('big_hand', skinElement.getNode()),
        GetElement.id('small_hand', skinElement.getNode())
    ], 'skinTypeButtonActive',  0, (e, i) => skinData[skinID].smallHand = (i === 1)).setValue(isSmallHand * 1);

    skinElement.getChild('skinEditor', (node) => {
        node.setEvent({
            click: () => skinEditor.show(skinData[skinID])
        })
    }).getChild('skinName', (node) => {
        node.setEvent({
            input: (e) => skinData[skinID].name = e.currentTarget.value
        })
    })
}

const getPositionArray = (size = [ 1, 1 ], startPos = [ 0, 0 ]) => Array.from({ length: size[1] }, (v, _) => Array.from({ length: size[0] }, (v, i) => [ startPos[0] + i, startPos[1] + _ ])).reduce((p, c) => [...p, ...c]);
const getArrayOfPositon = (pos = [[], []]) => Array.from(pos, (v, k) => getPositionArray(v[0], v[1])).reduce((p, c) => [...p, ...c]);

const pasteImagePixel = (editImageArray, copyImageArray, editImgWidth, imgWidth, position = [ [ 0, 0 ] ], drawPosition = [ [ 0, 0 ] ] ) => {
    position.forEach((pos, index) => {
        const [ r, g, b, a ] = ImageHandle.getPixel(copyImageArray, pos[1] * imgWidth + pos[0]);
        if (a !== 0) {
            let px = drawPosition[index][1] * editImgWidth + drawPosition[index][0];
            editImageArray[px * 4] = r;
            editImageArray[px * 4 + 1] = g;
            editImageArray[px * 4 + 2] = b;
            editImageArray[px * 4 + 3] = a;
        }
    })
    return editImageArray;
}

const onSkinImported = async (data, name) => {
    const match = name.match(/\.[^/.]+$/g);
    const fTyp = match && match[0] ? match[0].toLowerCase() : '';
    if (!['.mcpack', '.zip'].includes(fTyp)) {
        let pngData;
        try { pngData = await ensurePngDataUrl(data); }
        catch (error) { return; }
        ImageHandle.getImageData(pngData, (imageData, size) => {
        if (size.width !== size.height) return;
        const normalized = normalizeSkinImageData(imageData, size.width);
        imageData = normalized.data;
        const isSize64 = normalized.size === 64;
        const isSmallHand = detectSmallHand(imageData, normalized.size);            
            ImageHandle.dataToImage(pasteImagePixel(Array.from({ length: (isSize64 ? 16 : 32) ** 2 * 4 }, () => 0), imageData, 16, 64,
                getArrayOfPositon([
                    [ [ 6, 1 ], [ 9, 8 ] ],
                    [ [ 8, 7 ], [ 8, 9 ] ],
                    [ [ 3, 4 ], [ 20, 50 ] ],
                    [ [ 3, 4 ], [ 5, 18 ] ],
                    [ [ 2, 1 ], [ 20, 63 ] ],
                    [ [ 2, 1 ], [ 6, 31 ] ],
                    [ [ 3, 2 ], [ 40, 20 ] ],
                    [ [ 3, 2 ], [ 39, 52 ] ],
                    [ [ 2, 1 ], [ 40, 31 ] ],
                    [ [ 2, 1 ], [ 40, 62 ] ],

                    [ [ 8, 7 ], [ 40, 10 ] ],
                    [ [ 6, 2 ], [ 41, 9 ] ],
                    [ [ 8, 2 ], [ 20, 21 ] ],
                    [ [ 8, 2 ], [ 20, 39 ] ],
                    [ [ 8, 2 ], [ 20, 29 ] ],
                ]),
                [
                    ...getArrayOfPositon([
                        [ [ 6, 1 ], [ 5, 1 ] ],
                        [ [ 8, 7 ], [ 4, 2 ] ],
                        [ [ 3, 4 ], [ 8, 11 ] ],
                        [ [ 3, 4 ], [ 5, 11 ] ],
                        [ [ 2, 1 ], [ 8, 15 ] ],
                        [ [ 2, 1 ], [ 6, 15 ] ]
                    ]), [ 3, 8 ], [ 3, 9 ], [ 3, 10 ], [ 2, 8 ], [ 2, 9 ], [ 2, 10 ],
                    [ 12, 10 ], [ 12, 9 ], [ 12, 8 ], [ 13, 10 ], [ 13, 9 ], [ 13, 8 ],
                    [ 1, 8 ], [ 1, 9 ], [ 14, 9 ], [ 14, 8 ],

                    ...getArrayOfPositon([
                        [ [ 8, 7 ], [ 4, 3 ] ],
                        [ [ 6, 2 ], [ 5, 1 ] ],
                        [ [ 8, 2 ], [ 4, 9 ] ],
                        [ [ 8, 2 ], [ 4, 9 ] ],  
                        [ [ 8, 2 ], [ 4, 11 ] ],  
                    ])
                ],
            ), { width: 16, height: 16 }, base64 => 
                addSkin(pngData, base64, name.replace(/\.[^/.]+$/g, ''), isSmallHand, isSize64)
            );
        });
    }
    else {
        Object.keys(skinData).forEach(key => delete skinData[key]);
        fetch(data).then(res => res.blob()).then( v => {
            new JSZip().loadAsync(v).then(async zip => {
                new CreateNode(GetElement.id('skin-items-container')).removeChild();
                const manifest = await zip.file('manifest.json').async('string').then(v => v = JSON.parse(v));
                if (!(manifest.header.version[0] >= 2)) {
                    alert(`您只可以上传 2.0.0 或更高版本的资源包`);
                    return;
                } 
                skinOptions.packname = manifest.header.name; GetElement.id('packName').value = skinOptions.packname;
                for (const skin of manifest.subpacks) {
                    const { name, folder_name } = skin,
                        skinFolder = zip.folder('subpacks').folder(folder_name),
                        skinData = await skinFolder.file('totem.png').async('blob'),
                        textureData = await skinFolder.folder('textures').folder('items').file('totem.png').async('blob'),
                        _ = new FileReader();
                    _.readAsDataURL(skinData);
                    const img = new Image();
                    img.src = await new Promise(res => _.onload = e => res(e.target.result));
                    const { src: totemData } = img;
                    await new Promise( res => img.onload = () => res());
                    _.readAsDataURL(textureData);
                    img.src = await new Promise(res => _.onload = e => res(e.target.result));
                    await new Promise( res => img.onload = () => res());
                    const skinDataURL = await new Promise(resolve => {
                        ImageHandle.getImageData(totemData, (pixels, originalSize) => {
                            if (originalSize.width !== originalSize.height) return null;
                            addSkin(totemData, img.src.split(',')[1], name, skinFolder.folder('attachables').file('totem.json') !== null,
                                normalizeSkinImageData(pixels, originalSize.width).size === 64, folder_name);
                        });
                    });
                };
                updateSkinCounter();
            })
        })
    } 
}

ImportFile.setup(document.body, onSkinImported, undefined, false, false, 80,
() => new CreateNode(GetElement.id('drop-file-here')).setCSS({display: ''}),
() => new CreateNode(GetElement.id('drop-file-here')).setCSS({display: 'none'}))

ImportFile.setup(GetElement.id('importImage'), onSkinImported, undefined, false, true, 80);

new CreateNode(GetElement.id('download')).setEvent({
    click: () => {
        if (Object.keys(skinData).length === 0) alert('请先上传一张皮肤展开图再进行下载');
        else {
            // 未填写包名时，默认使用第一个皮肤的名字作为包名
            const packname = skinOptions.packname === 'Pack name...' ? `${skinData[Object.keys(skinData)[0]].name}-3D图腾` : skinOptions.packname;
            const uuid = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
            multiFetch({
                bedrockSrc: {
                    packs: {
                        'manifest.json': async (v) => {
                            const data = await v.json();
                            for (const dataKey of Object.keys(skinData)) {
                                data.subpacks.push(
                                    {
                                        folder_name: dataKey,
                                        name: skinData[dataKey].name,
                                        memory_tier: 1
                                    }
                                )
                            }
                            data.header.name = packname;
                            data.header.uuid = "$$$$$$$$-$$$$-$$$$-$$$$-$$$$$$$$$$$$".replace(/\$/g, () => Math.floor(Math.random() * 16).toString(16));
                            return JSON.stringify(data);
                        },
                        animations: {
                            'totem_firstperson.json': async (v) => {
                                return JSON.stringify((await v.json()))
                            },
                            'totem.json': async (v) => {
                                return JSON.stringify((await v.json()))
                            }
                        },
                        attachables: {
                            'totem.json': async (v) => {
                                return JSON.stringify((await v.json()))
                            }
                        },
                        render_controllers: {
                            'totem.render_controllers.json': async (v) => {
                                return JSON.stringify((await v.json()))
                            }
                        }
                    },
                    model: {
                        'totem_left_slim.geo.json': async (v) => {
                            return JSON.stringify((await v.json()))
                        },
                        'totem_left_small.geo.json': async (v) => {
                            return JSON.stringify((await v.json()))
                        },
                        'totem_right_slim.geo.json': async (v) => {
                            return JSON.stringify((await v.json()))
                        },
                        'totem_right_small.geo.json': async (v) => {
                            return JSON.stringify((await v.json()))
                        }
                    }
                }
            }).then(v => {
                const subpacks = {};
                Object.keys(skinData).forEach(e => {
                    const data = skinData[e];
                    subpacks[e] = {
                        'totem.png': [ data.data.split(',')[1] ],
                        'texts': {
                            'en_US.lang': `item.totem.name=${data.name}`
                        },
                        textures: {
                            items: {
                                'totem.png': [ data.texture ]
                            }
                        }
                    };
                    // 按手臂类型覆盖 attachable 的 geometry：
                    // 细手臂(slim)用默认的 asa_slim_*（bedrockSrc/packs/attachables/totem.json 即指向 slim），
                    // 粗手臂(small)才需要覆盖为 asa_small_*。
                    // 注意：早期版本把这里写成 if (data.smallHand) 且覆盖成 asa_small_*，
                    // 导致细手臂反而套了粗手臂模型、粗手臂用细手臂模型，两边都错配，
                    // 细手臂在游戏内表现为图腾变回平面贴图（模型 identifier 不匹配）。
                    if (!data.smallHand) {
                        const totem = JSON.parse(v.bedrockSrc.packs.attachables['totem.json']);
                        totem['minecraft:attachable'].description.geometry = {
                            totem_left: 'geometry.asa_small_totem_left',
                            totem_right: 'geometry.asa_small_totem_right'
                        }
                        subpacks[e]['attachables'] = {
                            'totem.json': JSON.stringify(totem)
                        }
                    }
                });
                new ObjectToZip({
                    ...v.bedrockSrc.packs,
                    models: {
                        entity: {
                            ...v.bedrockSrc.model
                        }
                    },
                    'pack_icon.png': [ skinData[Object.keys(skinData)[0]].texture ],
                    subpacks
                }).generateAsync().then(blob => {
                    // 手机浏览器不认识 .mcpack 扩展名时会按 blob 的 MIME(application/zip) 自动追加 .zip
                    // 改为 application/octet-stream 让浏览器保留原始文件名
                    HTML.downloadFile(new Blob([blob], { type: 'application/octet-stream' }), `${packname}.mcpack`);
                });
            })
        }
    }
})
