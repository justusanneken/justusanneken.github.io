(function () {
  var toc = document.querySelector('.toc');
  var jumpBtn = document.querySelector('.jump-top');

  if (jumpBtn) {
    window.addEventListener('scroll', function () {
      jumpBtn.classList.toggle('show', window.scrollY > 500);
    });
    jumpBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  if (toc) {
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    var sections = links
      .map(function (l) { return document.getElementById(l.getAttribute('href').slice(1)); })
      .filter(Boolean);

    var setActive = function (id) {
      links.forEach(function (l) {
        l.classList.toggle('active', l.getAttribute('href') === '#' + id);
      });
    };

    if ('IntersectionObserver' in window && sections.length) {
      var observer = new IntersectionObserver(
        function (entries) {
          var visible = entries.filter(function (e) { return e.isIntersecting; });
          if (visible.length) {
            visible.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
            setActive(visible[0].target.id);
          }
        },
        { rootMargin: '-15% 0px -70% 0px', threshold: 0 }
      );
      sections.forEach(function (s) { observer.observe(s); });
      if (sections[0]) setActive(sections[0].id);
    }
  }
})();
