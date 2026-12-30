/* Alles is geladen: eerste weergave, synchronisatie en offline gebruik starten. */
document.querySelectorAll('.app-version').forEach(el=>el.textContent=`Versie ${APP_VERSION}`);
renderAll();
persistLocalState();
setView('dashboard');
initFirebaseSync();
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('service-worker.js').catch(e=>console.warn('Offline gebruik niet beschikbaar',e));
