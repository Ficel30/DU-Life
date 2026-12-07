// Where the game server lives. Empty = same address as this page (when the Node server serves the game).
// On Vercel (or any other static host) the game talks to the Render server below.
(function () {
  var h = location.hostname;
  var sameOrigin = /onrender\.com$/.test(h) || h === 'localhost' || /^127\./.test(h);
  window.DU_API = sameOrigin ? '' : 'https://du-life.onrender.com/';
})();
