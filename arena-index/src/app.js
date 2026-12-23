// The index page is plain HTML; this adds the theme chooser and the channel Copy buttons.
(function () {
  const ATK = window.ArenaToolkit;
  document.getElementById('theme').append(ATK.ThemeChooser());

  document.querySelectorAll('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        ATK.Toast.show({ message: 'Link copied.', variant: 'success', duration: 3000 });
      } catch {
        ATK.Toast.show({ message: 'Couldn’t copy it. Open the channel and copy its address instead.', variant: 'alert', duration: 6000 });
      }
    });
  });
})();
