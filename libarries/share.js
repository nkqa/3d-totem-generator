document.getElementById('share-button').addEventListener('click', async () => {
    if (navigator.share) {
        try {
            await navigator.share({
                title: document.title,
                text: 'Check out this page:',
                url: window.location.href,
            });
            console.log('Page shared successfully');
        } catch (error) {
            console.error('Error sharing:', error);
        }
    } else {
        alert('Web Share API is not supported in your browser.');
    }
});