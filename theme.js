;(() => {
  const root = document.documentElement
  const key = 'fretz-theme'
  try {
    root.dataset.theme = localStorage.getItem(key) === 'light' ? 'light' : 'dark'
  } catch {}
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('theme')
    function update() {
      const light = root.dataset.theme === 'light'
      button.title = light ? 'Switch to dark mode' : 'Switch to light mode'
      button.setAttribute('aria-label', button.title)
      button.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 24 24">' +
        (light
          ? '<path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>'
          : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>') +
        '</svg>'
    }
    button.onclick = () => {
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'
      try {
        localStorage.setItem(key, root.dataset.theme)
      } catch {}
      update()
    }
    update()
  })
})()
