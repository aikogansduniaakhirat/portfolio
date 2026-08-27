// Small touches — type effect on hero, contact form feedback
(function () {
  // Type-safe smooth scroll for in-page anchors
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      const id = a.getAttribute('href');
      if (id.length > 1) {
        const el = document.querySelector(id);
        if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      }
    });
  });

  // Reorder projects: drag-and-drop simple impl using up/down buttons
  // (keeps it dependency-free, admin-only)
  const reorderForm = document.getElementById('reorder-form');
  if (reorderForm) {
    const inputs = reorderForm.querySelectorAll('input[name="order[]"]');
    inputs.forEach(function (input, idx) {
      const card = input.closest('[data-id]');
      if (!card) return;
      const up = card.querySelector('[data-up]');
      const down = card.querySelector('[data-down]');
      if (up) up.addEventListener('click', function () {
        if (idx === 0) return;
        const prev = inputs[idx - 1];
        const tmp = input.value;
        input.value = prev.value;
        prev.value = tmp;
        reorderForm.submit();
      });
      if (down) down.addEventListener('click', function () {
        if (idx === inputs.length - 1) return;
        const nxt = inputs[idx + 1];
        const tmp = input.value;
        input.value = nxt.value;
        nxt.value = tmp;
        reorderForm.submit();
      });
    });
  }
})();
