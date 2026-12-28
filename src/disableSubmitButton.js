// DOMが読み込まれた後に実行する
document.addEventListener('DOMContentLoaded', function() {
    const form = document.querySelector('form');
    const button = form?.querySelector('button[type="submit"]');
    if (!form || !button) {
        return;
    }

    let submitting = false;
    form.addEventListener('submit', function(event) {
        if (submitting) {
            event.preventDefault();
            return;
        }

        submitting = true;
        button.disabled = true;
        button.textContent = "送信中...";
        // 最初の送信はブラウザに任せる（フォームの検証とonsubmitを維持）。
    });
});
