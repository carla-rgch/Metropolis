// Maquette de réservation : fictive, n'envoie et n'enregistre rien.
export function initBooking() {
  const dlg = document.getElementById('booking');
  const openBtn = document.getElementById('open-booking');
  if (!dlg || !openBtn) return;
  const step1 = document.getElementById('booking-step-1');
  const step2 = document.getElementById('booking-step-2');
  const summary = document.getElementById('booking-summary');
  const out = document.getElementById('seats-value');
  let seats = 2;

  const setSeats = (n) => { seats = Math.max(1, Math.min(8, n)); out.textContent = seats; };
  const reset = () => { step1.hidden = false; step2.hidden = true; };

  openBtn.addEventListener('click', () => {
    reset();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  });
  document.getElementById('booking-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => openBtn.focus({ preventScroll: true }));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.getElementById('seats-minus').addEventListener('click', () => setSeats(seats - 1));
  document.getElementById('seats-plus').addEventListener('click', () => setSeats(seats + 1));
  document.getElementById('booking-next').addEventListener('click', () => {
    const slot = dlg.querySelector('input[name="slot"]:checked')?.value ?? '';
    summary.textContent = `${slot} — ${seats} place${seats > 1 ? 's' : ''}.`;
    step1.hidden = true; step2.hidden = false;
    summary.focus();
  });
  document.getElementById('booking-back').addEventListener('click', reset);
}
