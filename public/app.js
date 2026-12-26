// --- Pantalla completa automática en landscape para video PAC ---
function handleOrientationChangeForPacVideo() {
  const modal = document.getElementById('pacIframeModal');
  const videoContainer = document.getElementById('pacVideoContainer');
  const video = document.getElementById('pacVideoPlayer');
  if (!modal || !videoContainer || !video) return;
  const isModalOpen = !modal.classList.contains('hidden') && videoContainer.classList.contains('flex') && !videoContainer.classList.contains('hidden');
  if (!isModalOpen) return;
  const isLandscape = window.matchMedia('(orientation: landscape)').matches;
  if (isLandscape) {
    if (video.requestFullscreen) {
      video.requestFullscreen().catch(()=>{});
    } else if (video.webkitRequestFullscreen) {
      video.webkitRequestFullscreen();
    } else if (video.msRequestFullscreen) {
      video.msRequestFullscreen();
    }
  } else {
    if (document.fullscreenElement === video) {
      document.exitFullscreen && document.exitFullscreen();
    } else if (document.webkitFullscreenElement === video) {
      document.webkitExitFullscreen && document.webkitExitFullscreen();
    } else if (document.msFullscreenElement === video) {
      document.msExitFullscreen && document.msExitFullscreen();
    }
  }
}

window.addEventListener('orientationchange', handleOrientationChangeForPacVideo);
window.addEventListener('resize', handleOrientationChangeForPacVideo);

  // --- Config ---
  let FALLBACK_IMAGE = "https://www.appsheet.com/template/gettablefileurl?appName=AESA-CL-63567360&tableName=13_WEB&fileName=%2FFOTOS%2F372b073b.LINK_FOTO_FILE.122512.jpg";
  let EMERGENCY_IMAGE_URL = 'https://lh3.googleusercontent.com/d/1S4WjOgDQKLdOxyrZPr4WFbq-MPv-OVXT';

  // Category Icons Mapping
  const CATEGORY_ICONS = {
    'PETS': 'description',
    'Estándares': 'rule',
    'IPERC': 'warning_amber',
    'Capacitación': 'school',
    'Examen': 'quiz',
    'Otros': 'folder'
  };

  // --- State ---
  let appData = [];
  let groupedData = {};

  // --- Utilidad para obtener el enlace directo de imagen (Drive, AppSheet, etc.) ---
  function getDirectImageUrl(url) {
    if (!url) return '';
    var driveId = '';

    var m1 = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (m1) driveId = m1[1];

    if (!driveId) {
      var m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (m2) driveId = m2[1];
    }

    if (driveId) {
      return 'https://drive.google.com/uc?export=view&id=' + driveId;
    }

    if (url.indexOf('lh3.googleusercontent.com') !== -1 || url.indexOf('drive.google.com/uc') !== -1) {
      return url;
    }

    return url;
  }
  let carouselInterval;
  let currentSlide = 0;
  let touchStartX = 0;
  let touchEndX = 0;
  let searchTimeout = null;
  let currentCategoryItems = [];
  let displayedItemsCount = 0;
  const ITEMS_PER_PAGE = 12;

  // --- Global Error Handler ---
  window.onerror = function (message, source, lineno, colno, error) {
    console.error("Global JS Error:", message, "at", source, ":", lineno);
    const loader = document.getElementById('loadingOverlay');
    if (loader && !loader.classList.contains('hidden')) {
      hideLoader();
      const errorMsg = document.createElement('div');
      errorMsg.className = "fixed bottom-20 left-4 right-4 bg-red-600 text-white p-4 rounded-xl shadow-2xl z-[100] text-sm";
      errorMsg.innerHTML = '<strong>Error Crítico:</strong> ' + message + ' <br> <small>' + source + ':' + lineno + '</small>';
      document.body.appendChild(errorMsg);
    }
    return false;
  };

  // --- Initialization ---
  function updateLoadingStatus(msg) {
    const statusEl = document.getElementById('loadingStatusText');
    if (statusEl) statusEl.textContent = msg;
  }

  function bootstrapApp() {
    updateLoadingStatus("Iniciando aplicación...");

    const fetchTimeout = setTimeout(() => {
      const loader = document.getElementById('loadingOverlay');
      if (loader && !loader.classList.contains('hidden')) {
        updateLoadingStatus("Tiempo de espera agotado.");
        hideLoader();
        const dashboard = document.getElementById('dashboardView');
        if (dashboard) {
          dashboard.innerHTML = '<div class="text-center text-white p-8 bg-black/50 rounded-xl">La carga está tardando demasiado. <br> Revisa tu conexión o intenta recargar la página.</div>';
          dashboard.classList.remove('hidden');
        }
      }
    }, 30000);

    try {
      updateLoadingStatus("Consultando servidor...");

      fetch('/api/data')
        .then(function(r) {
          if (!r.ok) throw new Error('Error HTTP: ' + r.status);
          return r.json();
        })
        .then(function(data) {
          updateLoadingStatus("Datos recibidos correctamente.");
          clearTimeout(fetchTimeout);
          onDataSuccess(data);
        })
        .catch(function(err) {
          updateLoadingStatus("Error en el servidor.");
          clearTimeout(fetchTimeout);
          onDataFailure(err);
        });

      loadDirectos();
      loadPageConfig();

      // Event Listeners (robustos)
      const closeModalBtn = document.getElementById('closeModal');
      if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
      const modalEl = document.getElementById('modal');
      if (modalEl) modalEl.addEventListener('click', (e) => {
        if (e.target.id === 'modal') closeModal();
      });
      const emergencyModal = document.getElementById('emergencyModal');
      if (emergencyModal) emergencyModal.addEventListener('click', (e) => {
        if (e.target.id === 'emergencyModal') closeEmergencyModal();
      });
      const searchInput = document.getElementById('searchInput');
      if (searchInput) searchInput.addEventListener('input', handleSearchDebounced);
      initGlobalLanternEffect();

      // --- PAC EXTERNO MODAL ---
      const openBtn = document.getElementById('openPacExternalBtn');
      const modal = document.getElementById('pacExternalModal');
      const closeBtn = document.getElementById('closePacExternalModal');
      if (openBtn && modal && closeBtn) {
        openBtn.onclick = () => {
          modal.style.display = 'flex';
          document.body.style.overflow = 'hidden';
        };
        closeBtn.onclick = () => {
          modal.style.display = 'none';
          document.body.style.overflow = '';
        };
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            modal.style.display = 'none';
            document.body.style.overflow = '';
          }
        });
      }
    } catch (err) {
      updateLoadingStatus("Error de inicio.");
      hideLoader();
      alert('Error crítico en la inicialización: ' + (err && err.message ? err.message : err));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapApp);
  } else {
    bootstrapApp();
  }

  function initGlobalLanternEffect() {
    if (window.innerWidth < 768) return;
    const target = document.body;
    if (!target) return;

    const setPosition = (clientX, clientY) => {
      target.style.setProperty('--x', clientX + 'px');
      target.style.setProperty('--y', clientY + 'px');
    };

    document.addEventListener('mousemove', (e) => {
      setPosition(e.clientX, e.clientY);
    });

    document.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length === 0) return;
      setPosition(e.touches[0].clientX, e.touches[0].clientY);
      target.classList.add('is-touch-active');
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!e.touches || e.touches.length === 0) return;
      setPosition(e.touches[0].clientX, e.touches[0].clientY);
      target.classList.add('is-touch-active');
    }, { passive: true });

    document.addEventListener('touchend', () => {
      target.classList.remove('is-touch-active');
    });
  }

  function applyLanternEffect(element) {
    if (window.innerWidth < 768) return;
    const updateLantern = (clientX, clientY) => {
      const rect = element.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      element.style.setProperty('--mouse-x', x + 'px');
      element.style.setProperty('--mouse-y', y + 'px');
    };

    element.addEventListener('mousemove', (e) => {
      updateLantern(e.clientX, e.clientY);
      element.classList.add('is-lit');
    });

    element.addEventListener('mouseleave', () => {
      element.classList.remove('is-lit');
    });

    element.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length === 0) return;
      updateLantern(e.touches[0].clientX, e.touches[0].clientY);
      element.classList.add('is-lit');
    }, { passive: true });

    element.addEventListener('touchmove', (e) => {
      if (!e.touches || e.touches.length === 0) return;
      updateLantern(e.touches[0].clientX, e.touches[0].clientY);
      element.classList.add('is-lit');
    }, { passive: true });

    element.addEventListener('touchend', () => {
      element.classList.remove('is-lit');
    });
  }

  function onDataSuccess(data) {
    console.log("Data received from backend:", data);
    try {
      if (!data || data.length === 0) {
        console.warn("No data received or empty array.");
        showEmptyState(true);
        hideLoader();
        return;
      }
      initApp(data);
    } catch (err) {
      console.error("Error in onDataSuccess:", err);
      hideLoader();
      const dashboard = document.getElementById('dashboardView');
      if (dashboard) {
        dashboard.innerHTML = `<div class="text-center text-red-500 p-8 bg-white rounded-xl">Error al procesar datos: ${err.message}</div>`;
        dashboard.classList.remove('hidden');
      }
    }
  }

  function onDataFailure(error) {
    console.error("Error fetching data:", error);
    hideLoader();
    const container = document.getElementById('dashboardView');
    container.innerHTML = `<div class="text-center text-red-500 p-8">Error al cargar datos. Por favor recarga la página. <br> ${error.message}</div>`;
    container.classList.remove('hidden');
  }

  function initApp(data) {
    appData = data;

    const comunicados = appData.filter(item => item.CATEGORIA === 'Comunicado').sort((a, b) => (Number(a.ORDEN) || 0) - (Number(b.ORDEN) || 0));
    const others = appData.filter(item => item.CATEGORIA !== 'Comunicado');

    groupedData = groupAndSort(others);

    renderHero(comunicados);
    renderDashboard(groupedData);

    hideLoader();
  }

  function groupAndSort(data) {
    const groups = data.reduce((acc, item) => {
      const cat = item.CATEGORIA || 'Otros';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(item);
      return acc;
    }, {});

    Object.keys(groups).forEach(cat => {
      groups[cat].sort((a, b) => (Number(a.ORDEN) || 999) - (Number(b.ORDEN) || 999));
    });

    return groups;
  }

  // --- Render Functions ---

  function renderHero(items) {
    const container = document.getElementById('heroSection');
    const innerContainer = document.getElementById('carouselContainer');
    const indicators = document.getElementById('carouselIndicators');

    if (!items || items.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    innerContainer.innerHTML = '';
    indicators.innerHTML = '';

    items.forEach((item, index) => {
      const isHidden = index === 0 ? '' : 'carousel-hidden opacity-0';

      const slide = document.createElement('div');
      slide.className = `absolute inset-0 w-full h-full transition-opacity duration-1000 ease-in-out ${isHidden}`;
      slide.dataset.index = index;
      slide.onclick = () => {
        window.currentCategoryItems = items;
        openModal(item);
      };

      const heroImgUrl = getDirectImageUrl((item.LINK_FOTO && item.LINK_FOTO.toString().trim() !== "") ? item.LINK_FOTO : FALLBACK_IMAGE);

      slide.innerHTML =
                 '<div class="relative w-full h-full cursor-pointer">' +
                    '<img src="' + heroImgUrl + '" alt="Comunicado" loading="lazy" class="w-full h-full object-cover" onerror="this.src=\'' + FALLBACK_IMAGE + '\'">' +
                    '<button class="absolute top-4 right-4 bg-white text-aesa-blue hover:bg-aesa-blue hover:text-white font-bold py-1.5 px-4 rounded text-xs transition-all flex items-center gap-1 shadow-md border-2 border-aesa-blue z-30">' +
                        'LEER MÁS' +
                        '<span class="material-icons text-[10px]">arrow_forward</span>' +
                    '</button>' +
                    '<div class="absolute inset-0 z-20 flex flex-col justify-end items-start px-6 md:px-12 pb-5 md:pb-7 max-w-4xl">' +
                        '<span class="absolute top-4 left-6 md:left-12 inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-full bg-red-700 text-white text-[10px] font-bold uppercase tracking-wider mb-2 shadow-sm animate-pulse">' +
                            '<span class="material-icons text-[10px]">campaign</span> ' +
                            'Comunicado' +
                        '</span>' +
                        '<div class="self-start max-w-2xl translate-y-2 md:translate-y-3">' +
                        '<h2 class="bg-black/50 rounded-md px-3 py-1.5 self-start max-w-2xl text-xl md:text-3xl font-bold text-white mb-1 leading-[0.6] font-condensed line-clamp-1">' +
                                item.TITULO +
                            '</h2>' +
                            '<p class="bg-black/50 rounded-md px-3 py-1.5 self-start max-w-2xl text-gray-200 text-xs md:text-sm line-clamp-2 mb-0 leading-[0.7]">' +
                                item.DESCRIPCION_CORTA +
                            '</p>' +
                        '</div>' +
                    '</div>' +
                '</div>';
      slide.dataset.itemIndex = index;
      innerContainer.appendChild(slide);

      const dot = document.createElement('button');
      dot.className = `w-2 h-2 rounded-full transition-all duration-300 ${index === 0 ? 'bg-red-700 w-4' : 'bg-white/50 hover:bg-white'}`;
      dot.onclick = (e) => {
        e.stopPropagation();
        goToSlide(index);
      };
      indicators.appendChild(dot);
    });

    if (items.length > 1) {
      startCarousel(items.length);

      const carousel = document.getElementById('heroSection');
      carousel.addEventListener('touchstart', e => {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });

      carousel.addEventListener('touchend', e => {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe(items.length);
      }, { passive: true });
    }
  }

  function handleSwipe(total) {
    const threshold = 50;
    if (touchEndX < touchStartX - threshold) {
      const next = (currentSlide + 1) % total;
      goToSlide(next);
      startCarousel(total);
    }
    if (touchEndX > touchStartX + threshold) {
      const prev = (currentSlide - 1 + total) % total;
      goToSlide(prev);
      startCarousel(total);
    }
  }

  function startCarousel(total) {
    if (carouselInterval) clearInterval(carouselInterval);
    carouselInterval = setInterval(() => {
      const next = (currentSlide + 1) % total;
      goToSlide(next);
    }, 5000);
  }

  function goToSlide(index) {
    const slides = document.querySelectorAll('#carouselContainer > div');
    const dots = document.querySelectorAll('#carouselIndicators button');

    if (!slides[currentSlide]) return;

    slides[currentSlide].classList.add('carousel-hidden');
    slides[currentSlide].classList.add('opacity-0');
    dots[currentSlide].className = 'w-2 h-2 rounded-full bg-white/50 hover:bg-white transition-all duration-300';

    currentSlide = index;
    slides[currentSlide].classList.remove('carousel-hidden');
    slides[currentSlide].classList.remove('opacity-0');
    dots[currentSlide].className = 'w-4 h-2 rounded-full bg-red-700 transition-all duration-300';
  }

  // --- Navigation Logic ---

  function renderDashboard(groups) {
    const view = document.getElementById('dashboardView');
    view.classList.remove('hidden');
    view.classList.add('fade-in');

    document.getElementById('detailView').classList.add('hidden');
    document.getElementById('emptyState').classList.add('hidden');

    const container = document.getElementById('categoryButtonsGrid');
    container.innerHTML = '';

    const categories = Object.keys(groups).sort();

    categories.forEach((cat, index) => {
      const count = groups[cat].length;
      const icon = CATEGORY_ICONS[cat] || 'folder';

      const btn = document.createElement('div');
      btn.className = "bg-white/90 p-4 h-28 rounded-2xl shadow-sm border border-white/40 hover:shadow-lg hover:border-aesa-blue transition-all duration-300 cursor-pointer group relative card-anim mining-surface";
      btn.style.animationDelay = `${index * 0.05}s`;
      btn.onclick = () => showCategoryDetail(cat);

      btn.innerHTML =
        '<div class="h-full flex flex-col justify-between min-w-0 pr-6">' +
          '<h3 class="font-bold text-lg md:text-xl font-display text-aesa-dark group-hover:text-aesa-blue transition-colors uppercase tracking-tight whitespace-nowrap overflow-hidden category-title min-w-0 pr-0">' +
            cat +
          '</h3>' +
          '<div class="flex items-center gap-3 min-w-0 mt-2">' +
            '<div class="w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-sm shrink-0 group-hover:bg-aesa-gray transition-colors">' +
              '<span class="material-icons text-amber-500 text-[22px] group-hover:scale-110 transition-transform duration-300 leading-none">folder</span>' +
            '</div>' +
            '<p class="text-slate-600 text-sm leading-tight font-medium">' + count + ' Items</p>' +
          '</div>' +
        '</div>' +
        '<span class="material-icons absolute right-2 top-1/2 -translate-y-1/2 text-gray-300 group-hover:text-aesa-blue group-hover:translate-x-0.5 transition-all text-lg">chevron_right</span>';
      applyLanternEffect(btn);
      container.appendChild(btn);
    });

    setTimeout(() => {
      const titles = container.querySelectorAll('.category-title');
      titles.forEach(title => {
        let size = parseFloat(window.getComputedStyle(title).fontSize) || 16;
        title.style.fontSize = size + 'px';
        while (title.scrollWidth > title.clientWidth && size > 10) {
          size -= 0.5;
          title.style.fontSize = size + 'px';
        }
      });
    }, 10);
  }

  function showCategoryDetail(categoryName) {
    document.getElementById('dashboardView').classList.add('hidden');
    const detailView = document.getElementById('detailView');
    detailView.classList.remove('hidden');
    detailView.classList.add('fade-in');

    document.getElementById('currentCategoryTitle').textContent = categoryName;

    window.currentCategoryItems = groupedData[categoryName] || [];
    window.displayedItemsCount = 0;
    const grid = document.getElementById('cardsGrid');
    grid.innerHTML = '';

    let loadMoreContainer = document.getElementById('loadMoreContainer');
    if (!loadMoreContainer) {
      loadMoreContainer = document.createElement('div');
      loadMoreContainer.id = 'loadMoreContainer';
      loadMoreContainer.className = 'col-span-full flex justify-center mt-8 mb-4';
      detailView.appendChild(loadMoreContainer);
    } else {
      loadMoreContainer.innerHTML = '';
    }

    loadMoreItems();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function loadMoreItems() {
    const grid = document.getElementById('cardsGrid');
    const loadMoreContainer = document.getElementById('loadMoreContainer');

    const nextItems = window.currentCategoryItems.slice(window.displayedItemsCount, window.displayedItemsCount + ITEMS_PER_PAGE);

    nextItems.forEach((item, index) => {
      const card = createCard(item);
      card.classList.add('card-anim');
      card.style.animationDelay = `${index * 0.05}s`;
      grid.appendChild(card);
    });

    window.displayedItemsCount += nextItems.length;

    if (window.displayedItemsCount >= window.currentCategoryItems.length) {
      loadMoreContainer.innerHTML = '';
    } else {
      loadMoreContainer.innerHTML = '<button onclick="loadMoreItems()" class="bg-gray-100/50 hover:bg-gray-200/80 text-aesa-blue font-bold px-8 py-2.5 rounded-full border-2 border-aesa-blue transition-colors duration-300 shadow-md transform hover:scale-105">Cargar más documentos...</button>';
    }
  }

  function showDashboard() {
    document.getElementById('detailView').classList.add('hidden');
    document.getElementById('emptyState').classList.add('hidden');
    document.getElementById('searchInput').value = '';

    const dashboard = document.getElementById('dashboardView');
    dashboard.classList.remove('hidden');
    dashboard.classList.add('fade-in');

    renderDashboard(groupedData);
  }

    function createCard(item, highlightTerm = '') {
    const div = document.createElement('article');
    div.className = "bg-white/95 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 border border-gray-200 flex flex-col h-full card-hover cursor-pointer group card-item flashlight-card";
    div.dataset.title = (item.TITULO || "").toLowerCase();
    div.dataset.desc = (item.DESCRIPCION_CORTA || "").toLowerCase();
    div.onclick = () => openModal(item);

    const imgUrl = getDirectImageUrl((item.LINK_FOTO && item.LINK_FOTO.toString().trim() !== "") ? item.LINK_FOTO : FALLBACK_IMAGE);

    let titleHtml = item.TITULO;
    let descHtml = item.DESCRIPCION_CORTA;

    if (highlightTerm) {
      const regex = new RegExp(`(${highlightTerm})`, 'gi');
      titleHtml = titleHtml.replace(regex, '<mark>$1</mark>');
      descHtml = descHtml.replace(regex, '<mark>$1</mark>');
    }

    div.innerHTML =
    '<div class="h-28 overflow-hidden relative bg-gray-100">' +
          '<img src="' + imgUrl + '" alt="' + item.TITULO + '" loading="lazy" class="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500" onerror="this.src=\'' + FALLBACK_IMAGE + '\'">' +
          '<div class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300"></div>' +
        '</div>' +
        '<div class="p-3 flex flex-col flex-grow bg-white">' +
          '<h3 class="text-sm font-bold font-condensed text-aesa-dark mb-1 leading-tight group-hover:text-aesa-blue transition-colors line-clamp-2">' +
            titleHtml +
          '</h3>' +
          '<p class="text-[11px] text-gray-500 line-clamp-2 mb-3 flex-grow leading-snug">' +
            descHtml +
          '</p>' +
          '<div class="mt-auto border-t border-gray-50 pt-2">' +
            '<button class="text-[11px] font-bold text-white bg-aesa-blue hover:bg-blue-900 w-full py-1.5 rounded transition-colors uppercase tracking-wide opacity-90 hover:opacity-100 shadow-sm group-hover:shadow hover:translate-y-px">' +
              'VER' +
            '</button>' +
          '</div>' +
        '</div>';

    applyLanternEffect(div);

    return div;
    }

  // --- Interaction Functions ---

  function handleSearchDebounced(e) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      handleSearch(e);
    }, 350);
  }

  function handleSearch(e) {
    const term = e.target.value.toLowerCase().trim();
    const resultsContainer = document.getElementById('searchResultsOverlay');

    if (term === '') {
      resultsContainer.innerHTML =
      '<div class="col-span-full text-center text-gray-500 mt-20">' +
                '<span class="material-icons text-6xl mb-4 opacity-50">manage_search</span>' +
                '<p class="text-xl">Escribe para comenzar a buscar...</p>' +
            '</div>';
      return;
    }

    resultsContainer.innerHTML = '';
    let foundCount = 0;

    Object.values(groupedData).flat().forEach((item, index) => {
      const title = (item.TITULO || "").toLowerCase();
      const desc = (item.DESCRIPCION_CORTA || "").toLowerCase();

      if (title.includes(term) || desc.includes(term)) {
        const card = createCard(item, term);
        card.onclick = () => {
          closeSearch();
          openModal(item);
        };

        card.classList.add('card-anim');
        card.style.animationDelay = `${foundCount * 0.05}s`;
        resultsContainer.appendChild(card);
        foundCount++;
      }
    });

    if (foundCount === 0) {
      resultsContainer.innerHTML =
    '<div class="col-span-full text-center text-gray-500 mt-20">' +
                '<span class="material-icons text-6xl mb-4 opacity-50">search_off</span>' +
                '<p class="text-xl">No se encontraron resultados para "' + term + '"</p>' +
                '<p class="text-sm mt-2">Intenta con otros términos.</p>' +
            '</div>';
    }
  }

  function showEmptyState(show) {
    const emptyEl = document.getElementById('emptyState');
    if (show) {
      emptyEl.classList.remove('hidden');
      document.getElementById('dashboardView').classList.add('hidden');
    } else {
      emptyEl.classList.add('hidden');
    }
  }

  function hideLoader() {
    const loader = document.getElementById('loadingOverlay');
    if (!loader) return;

    loader.style.opacity = '0';
    loader.style.pointerEvents = 'none';

    setTimeout(() => {
      loader.classList.add('hidden');
      document.body.style.overflow = '';
    }, 500);
  }

  function sanitizeHTML(str) {
    if (!str) return '';
    return str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/\bon\w+\s*=/gi, '')
      .replace(/javascript:/gi, '#');
  }

  // --- Mostrar botón PAC externo y renderizar tabla PAC correctamente ---
  function renderDescriptionContent(rawDescription, category) {
    const descEl = document.getElementById('modalDescription');
    if (!descEl) return;

    let value = String(rawDescription || "Sin descripción disponible.");
    value = sanitizeHTML(value);
    const normalizedCategory = String(category || "").trim().toUpperCase();

    descEl.innerHTML = "";

    if (normalizedCategory === 'PAC') {
      descEl.style.whiteSpace = 'normal';
      const parser = new DOMParser();
      const doc = parser.parseFromString(value, 'text/html');
      const tableEl = doc.querySelector('table');

      const pacBtnContainer = document.getElementById('pacExternalBtnContainer');
      if (pacBtnContainer) {
        const pacBtnClone = pacBtnContainer.cloneNode(true);
        pacBtnClone.style.display = '';
        const openBtn = pacBtnClone.querySelector('#openPacExternalBtn');
        const modal = document.getElementById('pacExternalModal');
        const closeBtn = document.getElementById('closePacExternalModal');
        if (openBtn && modal && closeBtn) {
          openBtn.onclick = () => {
            modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';
          };
          closeBtn.onclick = () => {
            modal.style.display = 'none';
            document.body.style.overflow = '';
          };
          modal.addEventListener('click', (e) => {
            if (e.target === modal) {
              modal.style.display = 'none';
              document.body.style.overflow = '';
            }
          });
        }
        descEl.appendChild(pacBtnClone);
      }

      const hasPlayableExtension = (url) => /\.(mp4|webm|ogg|m4v|mov)(?:[?#].*)?$/i.test(String(url || '').trim());

      if (tableEl) {
        const rows = tableEl.querySelectorAll('tbody tr');
        rows.forEach((row) => {
          const cells = row.querySelectorAll('td');
          const getUrlFromCell = (cell) => {
            if (!cell) return '';
            const existingAnchor = cell.querySelector('a[href]');
            if (existingAnchor) return String(existingAnchor.getAttribute('href') || existingAnchor.href || '').trim();
            const raw = String(cell.textContent || '').trim();
            const match = raw.match(/https?:\/\/[^\s]+/);

            return match ? match[0].trim() : '';
          };
          const map = [
            { idx: 1, cls: 'btn-examen', label: 'Rendir' },
            { idx: 2, cls: 'btn-presentacion', label: 'Ver' },
            { idx: 3, cls: 'btn-video', label: 'Ver' }
          ];
          map.forEach(({ idx, cls, label }) => {
            const cell = cells[idx];
            if (!cell) return;
            const url = getUrlFromCell(cell);
            if (!url) {
              cell.textContent = 'Sin enlace';
              cell.classList.add('pac-empty-link');
              return;
            }
            let anchor = cell.querySelector('a');
            if (!anchor) {
              anchor = document.createElement('a');
              cell.textContent = '';
              cell.appendChild(anchor);
            }
            anchor.classList.remove('btn-examen', 'btn-presentacion', 'btn-video');
            anchor.classList.add('btn', cls);
            anchor.textContent = label;
            anchor.href = 'javascript:void(0);';

            const rowTitle = cells[0] ? cells[0].textContent.trim() : 'Documento';
            const modalTitle = label + ': ' + rowTitle;

            anchor.onclick = (e) => {
              e.preventDefault();
              const isDirectVideo = /\.(mp4|webm|ogg|m4v|mov)(\?|#|$)/i.test(url);
              if (isDirectVideo) {
                openPacIframe(url, modalTitle);
                setTimeout(() => {
                  const video = document.getElementById('pacVideoPlayer');
                  if (video) {
                    video.onerror = function() {
                      alert('No se pudo reproducir el video. Puede estar protegido o bloqueado por el navegador. Intenta abrirlo en una nueva pestaña.');
                    };
                  }
                }, 500);
              } else {
                openPacIframe(url, modalTitle);
              }
            };
          });
        });

        tableEl.className = 'w-full border-collapse bg-white rounded-xl overflow-hidden shadow-lg mt-0 table-fixed';
        const thead = tableEl.querySelector('thead');
        if (thead) thead.className = 'bg-[#1f2937] text-white';
        tableEl.querySelectorAll('th').forEach(th => {
          th.className = 'px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wide';
        });
        tableEl.querySelectorAll('tbody tr').forEach(row => {
          row.className = 'transition-colors duration-200 hover:bg-gray-50 border-b border-gray-100 last:border-0';
          row.querySelectorAll('td').forEach((cell, idx) => {
            cell.className = 'px-2 py-2 text-[12px] text-gray-700 align-middle text-center border-b border-gray-100 last:border-0 break-words';
            if (idx === 0) {
              cell.className = 'px-2 py-2 text-[12px] font-semibold text-gray-900 align-middle text-left border-b border-gray-100 last:border-0 break-words';
            }
            const btn = cell.querySelector('.btn');
            if (btn) btn.className = btn.className + ' pac-btn';
          });
        });
      }

      const styleTag = document.createElement('style');
      styleTag.textContent =
        '#modalDescription .pac-html-content{font-family:\'Segoe UI\',Tahoma,Geneva,Verdana,sans-serif;background:linear-gradient(135deg,#f4f6f9,#e9eef5);padding:8px;border-radius:12px;}' +
        '#modalDescription .pac-note{margin:0 0 6px 0;color:#1f2937;font-weight:600;font-size:14px;}' +
        '#modalDescription .pac-table-container{max-width:100%;margin:auto;overflow-x:hidden;}' +
        '#modalDescription .pac-table-container table{width:100%;table-layout:fixed;}' +
        '#modalDescription .pac-table-container th:nth-child(1),#modalDescription .pac-table-container td:nth-child(1){width:46%;}' +
        '#modalDescription .pac-table-container th:nth-child(2),#modalDescription .pac-table-container td:nth-child(2){width:18%;}' +
        '#modalDescription .pac-table-container th:nth-child(3),#modalDescription .pac-table-container td:nth-child(3){width:18%;}' +
        '#modalDescription .pac-table-container th:nth-child(4),#modalDescription .pac-table-container td:nth-child(4){width:18%;}' +
        '#modalDescription .pac-table-container th,#modalDescription .pac-table-container td{overflow-wrap:anywhere;word-break:break-word;}' +
        '#modalDescription .pac-empty-link{color:#94a3b8 !important;font-size:11px !important;font-weight:600;font-style:italic;}' +
        '#modalDescription .btn{display:inline-flex;justify-content:center;align-items:center;width:100%;min-width:0;padding:6px 6px;border-radius:8px;text-decoration:none;font-weight:600;font-size:11px;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#fff;transition:0.3s ease;}' +
        '#modalDescription .pac-btn{text-align:center;}' +
        '#modalDescription .btn-examen{background:#2563eb;} #modalDescription .btn-examen:hover{background:#1d4ed8;}' +
        '#modalDescription .btn-presentacion{background:#10b981;} #modalDescription .btn-presentacion:hover{background:#059669;}' +
        '#modalDescription .btn-video{background:#f59e0b;} #modalDescription .btn-video:hover{background:#d97706;}' +
        '#modalDescription .pac-video-hint{margin:10px 2px 6px;font-size:12px;color:#334155;font-weight:600;}' +
        '#modalDescription .pac-inline-video{width:100%;margin-top:8px;border-radius:10px;background:#000;box-shadow:0 10px 25px rgba(15,23,42,0.25);aspect-ratio:16/9;}' +
        '@media(max-width:640px){' +
          '#modalDescription .pac-html-content{padding:6px;}' +
          '#modalDescription .pac-table-container th,#modalDescription .pac-table-container td{padding:6px 4px;font-size:10px;}' +
          '#modalDescription .btn{padding:5px 4px;font-size:10px;}' +
          '#modalDescription .pac-table-container th:nth-child(1),#modalDescription .pac-table-container td:nth-child(1){width:43%;}' +
          '#modalDescription .pac-table-container th:nth-child(2),#modalDescription .pac-table-container td:nth-child(2){width:19%;}' +
          '#modalDescription .pac-table-container th:nth-child(3),#modalDescription .pac-table-container td:nth-child(3){width:19%;}' +
          '#modalDescription .pac-table-container th:nth-child(4),#modalDescription .pac-table-container td:nth-child(4){width:19%;}' +
        '}';
      descEl.appendChild(styleTag);

      const wrapper = document.createElement('div');
      wrapper.className = 'pac-html-content';
      const note = document.createElement('p');
      note.className = 'pac-note';
      note.textContent = 'A continuación las capacitaciones del mes:';
      wrapper.appendChild(note);

      const tableContainer = document.createElement('div');
      tableContainer.className = 'pac-table-container';
      if (tableEl) {
        tableContainer.appendChild(tableEl);
      } else if (doc.body) {
        tableContainer.innerHTML = doc.body.innerHTML;
      } else {
        tableContainer.innerHTML = value;
      }
      wrapper.appendChild(tableContainer);
      descEl.appendChild(wrapper);
      return;
    }

    descEl.style.whiteSpace = 'normal';
    const hasHtmlTags = /<[a-z][\s\S]*>/i.test(value);
    if (hasHtmlTags) {
      descEl.innerHTML = value;
    } else {
      descEl.innerHTML = value.replace(/\n/g, '<br>');
    }
  }
  window.renderDescriptionContent = renderDescriptionContent;
  function openModal(item) {
    const modal = document.getElementById('modal');
    const modalContent = document.getElementById('modalContainer');

    window.currentModalIndex = window.currentCategoryItems.findIndex(i => i.TITULO === item.TITULO && i.ORDEN === item.ORDEN);

    const prevBtns = document.querySelectorAll('.modal-prev-btn');
    const nextBtns = document.querySelectorAll('.modal-next-btn');

    prevBtns.forEach(btn => {
      if (window.currentModalIndex <= 0) btn.classList.add('hidden');
      else btn.classList.remove('hidden');
    });

    nextBtns.forEach(btn => {
      if (window.currentModalIndex === -1 || window.currentModalIndex >= window.currentCategoryItems.length - 1) btn.classList.add('hidden');
      else btn.classList.remove('hidden');
    });

    document.getElementById('modalTitle').textContent = item.TITULO;

    const shortDescContainer = document.getElementById('modalShortDescContainer');
    const shortDescEl = document.getElementById('modalShortDesc');
    if (shortDescContainer && shortDescEl) {
      const shortDesc = (item.DESCRIPCION_CORTA || '').trim();
      if (shortDesc) {
        shortDescEl.textContent = shortDesc;
        shortDescContainer.classList.remove('hidden');
      } else {
        shortDescContainer.classList.add('hidden');
      }
    }

    renderDescriptionContent(item.DESCRIPCION_LARGA || item.DESCRIPCION_CORTA, item.CATEGORIA);

    let dateStr = "N/A";
    if (item.FECHA) {
      const dateObj = new Date(item.FECHA);
      if (!isNaN(dateObj.getTime())) {
        dateStr = dateObj.toLocaleDateString();
      } else {
        dateStr = String(item.FECHA);
      }
    }
    document.getElementById('modalDate').textContent = dateStr;

    const imgContainer = document.getElementById('modalImageContainer');
    const embedContainer = document.getElementById('modalEmbedContainer');
    const videoContainer = document.getElementById('modalVideoContainer');
    const img = document.getElementById('modalImage');
    const modalIframe = document.getElementById('modalIframe');
    const modalVideo = document.getElementById('modalVideo');
    const linkBtn = document.getElementById('modalLink');

    if (imgContainer) imgContainer.classList.add('hidden');
    if (embedContainer) embedContainer.classList.add('hidden');
    if (videoContainer) videoContainer.classList.add('hidden');
    if (modalIframe) modalIframe.src = '';
    if (modalVideo) { modalVideo.pause(); const src = modalVideo.querySelector('source'); if (src) src.src = ''; }
    if (linkBtn) { linkBtn.classList.add('hidden'); linkBtn.classList.remove('inline-flex'); }

    const linkInfo = (item.LINK_INFORMACION || '').trim();

    const getYouTubeId = (url) => {
      const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
      return m ? m[1] : null;
    };
    const getDriveFileId = (url) => {
      const m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]+)/);
      return m ? m[1] : null;
    };
    const isVideoFile = (url) => /\.(mp4|webm|ogg|m4v|mov)(\?|#|$)/i.test(url);

    const ytId = linkInfo ? getYouTubeId(linkInfo) : null;
    const driveId = linkInfo ? getDriveFileId(linkInfo) : null;
    const isVideo = linkInfo ? isVideoFile(linkInfo) : false;

    if (ytId) {
      if (modalIframe) modalIframe.src = 'https://www.youtube-nocookie.com/embed/' + ytId + '?rel=0&modestbranding=1';
      if (embedContainer) embedContainer.classList.remove('hidden');
    } else if (driveId) {
      if (modalIframe) modalIframe.src = 'https://drive.google.com/file/d/' + driveId + '/preview';
      if (embedContainer) embedContainer.classList.remove('hidden');
    } else if (isVideo) {
      const src = modalVideo ? modalVideo.querySelector('source') : null;
      if (src) src.src = linkInfo;
      if (modalVideo) modalVideo.load();
      if (videoContainer) videoContainer.classList.remove('hidden');
    } else {
      const imgUrl = getDirectImageUrl((item.LINK_FOTO && item.LINK_FOTO.toString().trim() !== '') ? item.LINK_FOTO : FALLBACK_IMAGE);
      if (img) img.src = imgUrl;
      if (imgContainer) imgContainer.classList.remove('hidden');

      if (linkInfo && linkInfo !== '#') {
        if (linkBtn) {
          linkBtn.classList.remove('hidden');
          linkBtn.classList.add('inline-flex');
          linkBtn.href = linkInfo;
        }
      }
    }

    modal.classList.remove('hidden');
  }

  window.navigateModal = function(direction) {
    if (window.currentModalIndex === -1 || window.currentCategoryItems.length === 0) return;
    const newIndex = window.currentModalIndex + direction;
    if (newIndex >= 0 && newIndex < window.currentCategoryItems.length) {
      const modalVideo = document.getElementById('modalVideo');
      const modalIframe = document.getElementById('modalIframe');
      if (modalVideo) {
        modalVideo.pause();
        const source = modalVideo.querySelector('source');
        if (source) source.src = '';
        modalVideo.load();
      }
      if (modalIframe) modalIframe.src = '';

      openModal(window.currentCategoryItems[newIndex]);
    }
  };

  function closeModal() {
    const modal = document.getElementById('modal');

    const modalVideo = document.getElementById('modalVideo');
    const modalIframe = document.getElementById('modalIframe');
    if (modalVideo) {
      modalVideo.pause();
      const source = modalVideo.querySelector('source');
      if (source) source.src = '';
      modalVideo.load();
    }
    if (modalIframe) modalIframe.src = '';

    modal.classList.add('hidden');
  }

  // --- Search Overlay Functions ---

  function openSearch() {
    const overlay = document.getElementById('searchOverlay');
    const input = document.getElementById('searchInput');
    overlay.classList.remove('hidden');
    setTimeout(() => input.focus(), 100);
  }

  function closeSearch() {
    const overlay = document.getElementById('searchOverlay');
    overlay.classList.add('hidden');
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const overlay = document.getElementById('searchOverlay');
      if (!overlay.classList.contains('hidden')) {
        closeSearch();
      }
    }
  });

  document.getElementById('searchOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'searchOverlay') closeSearch();
  });

  // --- Funciones de Zoom de Imagen ---
  let currentZoom = 1;
  let zoomMin = 1;
  let zoomMax = 4;

  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let translateX = 0;
  let translateY = 0;
  let lastTranslateX = 0;
  let lastTranslateY = 0;

  let initialPinchDistance = null;
  let initialZoom = 1;

  function openZoomModal() {
    const zoomModal = document.getElementById('zoomModal');
    const zoomImage = document.getElementById('zoomModalImage');
    const sourceImage = document.getElementById('modalImage');

    zoomImage.src = sourceImage.src;
    zoomModal.classList.remove('hidden');

    currentZoom = 1;
    translateX = 0;
    translateY = 0;
    lastTranslateX = 0;
    lastTranslateY = 0;
    updateZoomTransform();

    zoomModal.addEventListener('wheel', handleWheelZoom, { passive: false });

    zoomModal.addEventListener('touchstart', handleTouchStart, { passive: false });
    zoomModal.addEventListener('touchmove', handleTouchMove, { passive: false });
    zoomModal.addEventListener('touchend', handleTouchEnd);

    zoomImage.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    setTimeout(() => {
      zoomModal.classList.remove('opacity-0');
      zoomImage.classList.remove('scale-95');
      zoomImage.classList.add('scale-100');
    }, 10);
  }

  function closeZoomModal() {
    const zoomModal = document.getElementById('zoomModal');
    const zoomImage = document.getElementById('zoomModalImage');

    zoomModal.classList.add('opacity-0');
    zoomImage.classList.remove('scale-100');
    zoomImage.classList.add('scale-95');

    zoomModal.removeEventListener('wheel', handleWheelZoom);
    zoomModal.removeEventListener('touchstart', handleTouchStart);
    zoomModal.removeEventListener('touchmove', handleTouchMove);
    zoomModal.removeEventListener('touchend', handleTouchEnd);

    zoomImage.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', handleMouseUp);

    setTimeout(() => {
      zoomModal.classList.add('hidden');
    }, 300);
  }

  function updateZoomTransform() {
    const zoomImage = document.getElementById('zoomModalImage');
    if (zoomImage) {
      if (currentZoom === 1) {
        translateX = 0;
        translateY = 0;
      }

      zoomImage.style.transform = 'translate(' + translateX + 'px, ' + translateY + 'px) scale(' + currentZoom + ')';

      if (currentZoom > 1) {
        zoomImage.style.cursor = 'grab';
        if (isDragging) zoomImage.style.cursor = 'grabbing';
      } else {
        zoomImage.style.cursor = 'zoom-in';
      }
    }
  }

  function handleWheelZoom(e) {
    e.preventDefault();
    const zoomStep = 0.2;

    if (e.deltaY < 0) {
      currentZoom = Math.min(currentZoom + zoomStep, zoomMax);
    } else {
      currentZoom = Math.max(currentZoom - zoomStep, zoomMin);
    }

    updateZoomTransform();
  }

  function getPinchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function handleTouchStart(e) {
    if (e.touches.length === 2) {
      initialPinchDistance = getPinchDistance(e.touches);
      initialZoom = currentZoom;
      isDragging = false;
    } else if (e.touches.length === 1 && currentZoom > 1) {
      isDragging = true;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lastTranslateX = translateX;
      lastTranslateY = translateY;
    }
  }

  function handleTouchMove(e) {
    if (e.touches.length === 2 && initialPinchDistance !== null) {
      e.preventDefault();

      const currentDistance = getPinchDistance(e.touches);
      const pinchRatio = Math.pow(currentDistance / initialPinchDistance, 1.5);
      let newZoom = initialZoom * pinchRatio;
      currentZoom = Math.max(zoomMin, Math.min(newZoom, zoomMax));

      updateZoomTransform();
    } else if (e.touches.length === 1 && isDragging) {
      e.preventDefault();

      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      translateX = lastTranslateX + dx;
      translateY = lastTranslateY + dy;

      updateZoomTransform();
    }
  }

  function handleTouchEnd(e) {
    initialPinchDistance = null;
    if (e.touches.length === 0) {
      isDragging = false;
      lastTranslateX = translateX;
      lastTranslateY = translateY;
      updateZoomTransform();
    }
  }

  function handleMouseDown(e) {
    if (currentZoom > 1) {
      e.preventDefault();
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      lastTranslateX = translateX;
      lastTranslateY = translateY;
      updateZoomTransform();
    }
  }

  function handleMouseMove(e) {
    if (isDragging && currentZoom > 1) {
      e.preventDefault();
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      translateX = lastTranslateX + dx;
      translateY = lastTranslateY + dy;

      updateZoomTransform();
    }
  }

  function handleMouseUp() {
    if (isDragging) {
      isDragging = false;
      lastTranslateX = translateX;
      lastTranslateY = translateY;
      updateZoomTransform();
    }
  }

  // --- Funciones de Modal de Emergencia ---
  function openEmergencyModal() {
    const modal = document.getElementById('emergencyModal');
    const img = document.getElementById('emergencyImage');
    img.src = EMERGENCY_IMAGE_URL;

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      modal.classList.remove('opacity-0');
    }, 10);
  }

  function closeEmergencyModal() {
    const modal = document.getElementById('emergencyModal');
    if (modal) {
      modal.classList.add('opacity-0');
      setTimeout(() => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
      }, 300);
    }
  }

  // --- Funciones de Feedback ---
  function openFeedbackModal() {
    const modal = document.getElementById('feedbackModal');
    const container = document.getElementById('feedbackContainer');
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      modal.classList.add('opacity-100');
      modal.classList.remove('opacity-0');
      container.classList.remove('scale-95');
    }, 10);
  }

  function closeFeedbackModal() {
    const modal = document.getElementById('feedbackModal');
    const container = document.getElementById('feedbackContainer');
    modal.classList.add('opacity-0');
    modal.classList.remove('opacity-100');
    container.classList.add('scale-95');
    setTimeout(() => {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
      document.getElementById('feedbackText').value = '';
    }, 300);
  }

  function showToast(message, type = 'success') {
    let toast = document.getElementById('appToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'appToast';
      toast.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%) translateY(20px);z-index:9999;min-width:260px;max-width:90vw;padding:14px 20px;border-radius:12px;font-size:13px;font-weight:600;color:#fff;display:flex;align-items:center;gap:10px;box-shadow:0 8px 32px rgba(0,0,0,0.22);opacity:0;transition:all 0.35s cubic-bezier(.4,0,.2,1);pointer-events:none;';
      document.body.appendChild(toast);
    }
    const configs = {
      success: { bg: '#10b981', icon: 'check_circle' },
      error:   { bg: '#ef4444', icon: 'error' },
      warning: { bg: '#f59e0b', icon: 'warning' },
      info:    { bg: '#2b3a62', icon: 'info' }
    };
    const cfg = configs[type] || configs.info;
    toast.style.background = cfg.bg;
    toast.innerHTML = '<span class="material-icons" style="font-size:20px;flex-shrink:0">' + cfg.icon + '</span><span>' + message + '</span>';
    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(-50%) translateY(0)';
    });
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(20px)';
    }, 3500);
  }

  function submitFeedback() {
    const texto = document.getElementById('feedbackText').value.trim();
    if (texto.length < 5) {
      showToast('✏️ Por favor escribe un poco más antes de enviar.', 'warning');
      return;
    }

    const btn = document.getElementById('submitFeedbackBtn');
    const icon = document.getElementById('feedbackIconBtn');
    const label = document.getElementById('feedbackTextBtn');

    btn.disabled = true;
    btn.classList.add('opacity-50', 'cursor-not-allowed');
    label.textContent = 'Enviando...';
    icon.textContent = 'sync';
    icon.classList.add('animate-spin');

    fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comentario: texto })
    })
      .then(function(r) { return r.json(); })
      .then(function(response) {
        btn.disabled = false;
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
        label.textContent = 'Enviar Idea';
        icon.textContent = 'send';
        icon.classList.remove('animate-spin');
        if (response.status === 'success') {
          showToast('¡Gracias! Tu idea fue enviada correctamente. 🎉', 'success');
          closeFeedbackModal();
        } else {
          showToast('Hubo un problema al enviar: ' + response.message, 'error');
        }
      })
      .catch(function(err) {
        btn.disabled = false;
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
        label.textContent = 'Enviar Idea';
        icon.textContent = 'send';
        icon.classList.remove('animate-spin');
        showToast('Error de conexión. Intenta de nuevo.', 'error');
      });
  }

  // --- Funciones para el Modal de PAC (Iframe) ---
  function openPacIframe(url, title) {
    var modal = document.getElementById('pacIframeModal');
    var iframe = document.getElementById('pacIframe');
    var videoContainer = document.getElementById('pacVideoContainer');
    var videoPlayer = document.getElementById('pacVideoPlayer');
    var titleEl = document.getElementById('pacIframeTitle');
    var loader = document.getElementById('pacIframeLoader');
    var container = document.getElementById('pacIframeContainer');

    if (!modal) return;

    var finalUrl = url;
    var isDirectVideo = /\.(mp4|webm|ogg|m4v|mov)(\?|#|$)/i.test(url);

    var driveMatch = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]+)/);
    if (driveMatch) {
      finalUrl = 'https://drive.google.com/file/d/' + driveMatch[1] + '/preview';
      isDirectVideo = false;
    } else {
      var ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
      if (ytMatch) {
        finalUrl = 'https://www.youtube-nocookie.com/embed/' + ytMatch[1] + '?rel=0&modestbranding=1';
        isDirectVideo = false;
      }
    }

    if (titleEl) titleEl.textContent = title || 'PAC - Contenido';

    if (iframe) { iframe.classList.add('hidden'); iframe.src = ''; }
    if (videoContainer) videoContainer.classList.add('hidden');
    if (videoPlayer) { videoPlayer.pause(); }

    if (isDirectVideo) {
      if (videoContainer && videoPlayer) {
        videoContainer.classList.remove('hidden');
        var source = videoPlayer.querySelector('source');
        if (source) source.src = finalUrl;
        videoPlayer.load();
        videoPlayer.play().catch(function() { console.log('Autoplay blocked'); });
        if (loader) loader.classList.add('hidden');
      }
    } else {
      if (iframe) {
        iframe.classList.remove('hidden');
        iframe.src = finalUrl;
        if (loader) loader.classList.remove('hidden');
        iframe.onload = function() {
          if (loader) loader.classList.add('hidden');
        };
      }
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    setTimeout(function() {
      modal.classList.add('opacity-100');
      modal.classList.remove('opacity-0');
    }, 10);
  }

  function closePacIframe() {
    var modal = document.getElementById('pacIframeModal');
    var iframe = document.getElementById('pacIframe');
    var videoPlayer = document.getElementById('pacVideoPlayer');

    if (!modal) return;

    modal.classList.remove('opacity-100');
    modal.classList.add('opacity-0');

    if (videoPlayer) {
      videoPlayer.pause();
      var source = videoPlayer.querySelector('source');
      if (source) source.src = '';
      videoPlayer.load();
    }

    setTimeout(function() {
      modal.classList.add('hidden');
      if (iframe) {
        iframe.src = '';
        iframe.classList.add('hidden');
      }
      document.body.style.overflow = '';
    }, 300);
  }

  document.addEventListener('DOMContentLoaded', function() {
    var closeBtn = document.getElementById('pacIframeCloseBtn');
    if (closeBtn) closeBtn.onclick = closePacIframe;

    var modal = document.getElementById('pacIframeModal');
    if (modal) {
      modal.onclick = function(e) {
        if (e.target === modal) closePacIframe();
      };
    }
  });

// --- ACCESOS DIRECTOS desde hoja DIRECTOS ---
function loadDirectos() {
  fetch('/api/directos')
    .then(function(r) { return r.ok ? r.json() : []; })
    .then(function(items) {
      window._directosItems = items;
      renderDirectos(items);
    })
    .catch(function() {});
}

function renderDirectos(items) {
  var strip = document.getElementById('directosStrip');
  var section = document.getElementById('directosSection');
  if (!strip) return;
  if (!items) items = [];

  var btnStyle = 'scroll-snap-align:start; flex-shrink:0; width:60px; background:none; border:none; cursor:pointer; padding:0;';
  var labelStyle = 'font-size:7.5px; display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden; word-break:break-word; max-width:58px; background:rgba(0,0,0,0.45); border-radius:4px; padding:1px 3px; margin-top:3px;';

  var itemsHTML = items.map(function(item, i) {
    var titulo = (item.TITULO || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    var esIntervenciones = (item.TITULO || '').toLowerCase().indexOf('intervenciones') !== -1;
    var pingRing = esIntervenciones
      ? '<span class="absolute inset-0 rounded-full bg-red-400 animate-ping" style="opacity:0.65;"></span>'
      : '';
    var circleShadow = esIntervenciones
      ? 'box-sizing:border-box; border:1.5px solid #fff; box-shadow:0 0 0 1.5px #fff, 0 0 14px 4px #ef4444;'
      : 'box-sizing:border-box; border:1.5px solid #fff; box-shadow:0 0 0 1.5px #fff;';
    return (
      '<button onclick="openDirectoModal(' + i + ')" style="' + btnStyle + '" class="flex flex-col items-center">' +
      '<div class="relative" style="width:42px; height:42px;">' +
      pingRing +
      '<div class="relative w-full h-full rounded-full bg-red-600 hover:bg-red-700 active:scale-95 flex items-center justify-center transition-all duration-200" style="' + circleShadow + '">' +
      '<span class="material-icons text-white" style="font-size:20px;">open_in_new</span>' +
      '</div></div>' +
      '<span class="text-white text-center font-semibold leading-tight" style="' + labelStyle + '">' + titulo + '</span>' +
      '</button>'
    );
  }).join('');

  // Buzón de Mejoras — siempre al final
  var feedbackBtn = (
    '<button onclick="openFeedbackModal()" style="' + btnStyle + '" class="flex flex-col items-center">' +
    '<div class="relative" style="width:42px; height:42px;">' +
    '<div class="relative w-full h-full rounded-full bg-[#2b3a62] hover:bg-blue-800 active:scale-95 flex items-center justify-center transition-all duration-200" style="box-sizing:border-box; border:1.5px solid #fff; box-shadow:0 0 0 1.5px #fff;">' +
    '<span class="material-icons text-white" style="font-size:20px;">lightbulb</span>' +
    '</div></div>' +
    '<span class="text-white text-center font-semibold leading-tight" style="' + labelStyle + '">Buzón Mejoras</span>' +
    '</button>'
  );

  strip.innerHTML = itemsHTML + feedbackBtn;
  section.classList.remove('hidden');
}

function openDirectoModal(index) {
  var item = window._directosItems && window._directosItems[index];
  if (!item) return;
  var modal = document.getElementById('directoModal');
  var iframe = document.getElementById('directoModalIframe');
  var titleEl = document.getElementById('directoModalTitle');
  if (!modal || !iframe) return;
  if (titleEl) titleEl.textContent = item.TITULO || '';
  iframe.src = item.LINK || '';
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeDirectoModal() {
  var modal = document.getElementById('directoModal');
  var iframe = document.getElementById('directoModalIframe');
  if (!modal) return;
  modal.classList.add('hidden');
  if (iframe) iframe.src = '';
  document.body.style.overflow = '';
}

// Cerrar modal al tocar el fondo oscuro
document.addEventListener('DOMContentLoaded', function() {
  var modal = document.getElementById('directoModal');
  if (modal) modal.addEventListener('click', function(e) {
    if (e.target === modal) closeDirectoModal();
  });
});

// --- PWA Install Banner ---
(function() {
  var deferredPrompt = null;
  var banner = null;

  window.addEventListener('beforeinstallprompt', function(e) {
    e.preventDefault();
    deferredPrompt = e;

    // Mostrar el banner solo si no fue descartado antes en esta sesión
    if (sessionStorage.getItem('pwa-dismissed')) return;

    banner = document.getElementById('pwaInstallBanner');
    if (banner) {
      banner.style.display = 'flex';
      // Empujar el contenido hacia abajo para no tapar nada
      document.body.style.paddingTop = (banner.offsetHeight + 'px');
    }
  });

  document.addEventListener('DOMContentLoaded', function() {
    var installBtn = document.getElementById('pwaInstallBtn');
    var closeBtn = document.getElementById('pwaInstallClose');

    if (installBtn) {
      installBtn.addEventListener('click', function() {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function(result) {
          deferredPrompt = null;
          hidePwaBanner();
        });
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', function() {
        sessionStorage.setItem('pwa-dismissed', '1');
        hidePwaBanner();
      });
    }
  });

  function hidePwaBanner() {
    var b = document.getElementById('pwaInstallBanner');
    if (b) b.style.display = 'none';
    document.body.style.paddingTop = '';
  }

  // Ocultar el banner si ya está instalada como PWA
  window.addEventListener('appinstalled', function() {
    hidePwaBanner();
  });
})();

// --- Panel de Configuración (Admin) ---
let pageConfig = {};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toDateInputValue(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + mm + '-' + dd;
}

function getAdminAuth() {
  try {
    const raw = sessionStorage.getItem('adminAuth');
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function setAdminAuth(auth) {
  try { sessionStorage.setItem('adminAuth', JSON.stringify(auth)); } catch (e) {}
}

function clearAdminAuth() {
  try { sessionStorage.removeItem('adminAuth'); } catch (e) {}
}

function adminFetch(action, payload) {
  const auth = getAdminAuth() || {};
  return fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: action, id: auth.id, pass: auth.pass, payload: payload || {} })
  })
    .then(function(r) { return r.json(); })
    .then(function(response) {
      if (response && response.status === 'error' && /usuario o contrase/i.test(response.message || '')) {
        clearAdminAuth();
        showConfigLogin();
      }
      return response;
    });
}

// --- Configuración global de la página ---
function loadPageConfig() {
  fetch('/api/config')
    .then(function(r) { return r.ok ? r.json() : {}; })
    .then(function(cfg) { applyPageConfig(cfg); })
    .catch(function() {});
}

function applyPageConfig(cfg) {
  if (!cfg) return;
  pageConfig = Object.assign({}, pageConfig, cfg);

  if (cfg.TITULO_HEADER) {
    const titleEl = document.getElementById('headerTitle');
    if (titleEl) titleEl.textContent = cfg.TITULO_HEADER;
  }
  if (cfg.SUBTITULO_HEADER) {
    const subEl = document.getElementById('headerSubtitle');
    if (subEl) subEl.textContent = cfg.SUBTITULO_HEADER;
  }
  if (cfg.PIE_HEADER) {
    const footEl = document.getElementById('headerFooter');
    if (footEl) footEl.textContent = cfg.PIE_HEADER;
  }
  if (cfg.LOGO_URL) {
    const logoEl = document.getElementById('headerLogo');
    if (logoEl) logoEl.src = cfg.LOGO_URL;
  }
  if (cfg.FONDO_URL) {
    document.body.style.backgroundImage =
      "linear-gradient(rgba(0,0,0,0.50), rgba(0,0,0,0.50)), url('" + cfg.FONDO_URL + "')";
  }
  if (cfg.EMERGENCIA_IMG_URL) EMERGENCY_IMAGE_URL = cfg.EMERGENCIA_IMG_URL;
  if (cfg.IMAGEN_FALLBACK) FALLBACK_IMAGE = cfg.IMAGEN_FALLBACK;
}

function refreshPublicData() {
  fetch('/api/data')
    .then(function(r) { return r.ok ? r.json() : []; })
    .then(function(data) { if (data && data.length) initApp(data); })
    .catch(function() {});
}

// --- Modal y login ---
function openConfigModal() {
  const modal = document.getElementById('configModal');
  const container = document.getElementById('configContainer');
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  setTimeout(function() {
    modal.classList.add('opacity-100');
    modal.classList.remove('opacity-0');
    container.classList.remove('scale-95');
  }, 10);

  if (getAdminAuth()) {
    showConfigPanel();
  } else {
    showConfigLogin();
  }
}

function closeConfigModal() {
  const modal = document.getElementById('configModal');
  const container = document.getElementById('configContainer');
  modal.classList.add('opacity-0');
  modal.classList.remove('opacity-100');
  container.classList.add('scale-95');
  setTimeout(function() {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  }, 300);
}

function showConfigLogin() {
  document.getElementById('configLoginView').classList.remove('hidden');
  document.getElementById('configPanelView').classList.add('hidden');
  document.getElementById('configLogoutBtn').classList.add('hidden');
  document.getElementById('cfgLoginError').classList.add('hidden');
  document.getElementById('cfgLoginPass').value = '';
}

function showConfigPanel() {
  document.getElementById('configLoginView').classList.add('hidden');
  document.getElementById('configPanelView').classList.remove('hidden');
  document.getElementById('configLogoutBtn').classList.remove('hidden');
  fillGeneralForm();
  switchConfigTab('general');
}

function attemptAdminLogin() {
  const id = document.getElementById('cfgLoginId').value.trim();
  const pass = document.getElementById('cfgLoginPass').value;
  const errorEl = document.getElementById('cfgLoginError');
  const btn = document.getElementById('cfgLoginBtn');
  errorEl.classList.add('hidden');

  if (!id || !pass) {
    errorEl.textContent = 'Ingresa usuario y contraseña.';
    errorEl.classList.remove('hidden');
    return;
  }

  btn.disabled = true;
  btn.classList.add('opacity-50');

  fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'adminLogin', id: id, pass: pass })
  })
    .then(function(r) { return r.json(); })
    .then(function(response) {
      btn.disabled = false;
      btn.classList.remove('opacity-50');
      if (response.status === 'success') {
        setAdminAuth({ id: id, pass: pass });
        showConfigPanel();
      } else {
        errorEl.textContent = response.message || 'Usuario o contraseña incorrectos.';
        errorEl.classList.remove('hidden');
      }
    })
    .catch(function() {
      btn.disabled = false;
      btn.classList.remove('opacity-50');
      errorEl.textContent = 'Error de conexión. Intenta de nuevo.';
      errorEl.classList.remove('hidden');
    });
}

function logoutAdmin() {
  clearAdminAuth();
  showConfigLogin();
}

document.addEventListener('DOMContentLoaded', function() {
  const modal = document.getElementById('configModal');
  if (modal) {
    modal.addEventListener('click', function(e) {
      if (e.target.id === 'configModal') closeConfigModal();
    });
  }
});

// --- Tabs ---
function switchConfigTab(tab) {
  const map = { general: 'configTabGeneral', documentos: 'configTabDocumentos', directos: 'configTabDirectos' };
  Object.keys(map).forEach(function(t) {
    document.getElementById(map[t]).classList.toggle('hidden', t !== tab);
    document.getElementById('configTabBtn-' + t).classList.toggle('active', t === tab);
  });
  if (tab === 'documentos') loadAdminDocumentos();
  if (tab === 'directos') loadAdminDirectos();
}

// --- Tab General ---
function fillGeneralForm() {
  document.getElementById('cfgTituloHeader').value = pageConfig.TITULO_HEADER || '';
  document.getElementById('cfgSubtituloHeader').value = pageConfig.SUBTITULO_HEADER || '';
  document.getElementById('cfgPieHeader').value = pageConfig.PIE_HEADER || '';
  document.getElementById('cfgLogoUrl').value = pageConfig.LOGO_URL || '';
  document.getElementById('cfgFondoUrl').value = pageConfig.FONDO_URL || '';
  document.getElementById('cfgEmergenciaImgUrl').value = pageConfig.EMERGENCIA_IMG_URL || '';
  document.getElementById('cfgImagenFallback').value = pageConfig.IMAGEN_FALLBACK || '';
}

function saveGeneralConfig() {
  const btn = document.getElementById('cfgGeneralSaveBtn');
  const payload = {
    TITULO_HEADER: document.getElementById('cfgTituloHeader').value.trim(),
    SUBTITULO_HEADER: document.getElementById('cfgSubtituloHeader').value.trim(),
    PIE_HEADER: document.getElementById('cfgPieHeader').value.trim(),
    LOGO_URL: document.getElementById('cfgLogoUrl').value.trim(),
    FONDO_URL: document.getElementById('cfgFondoUrl').value.trim(),
    EMERGENCIA_IMG_URL: document.getElementById('cfgEmergenciaImgUrl').value.trim(),
    IMAGEN_FALLBACK: document.getElementById('cfgImagenFallback').value.trim()
  };

  btn.disabled = true;
  btn.classList.add('opacity-50');

  adminFetch('saveConfig', payload)
    .then(function(response) {
      btn.disabled = false;
      btn.classList.remove('opacity-50');
      if (response.status === 'success') {
        applyPageConfig(payload);
        showToast('Configuración guardada correctamente.', 'success');
      } else {
        showToast('Error al guardar: ' + (response.message || ''), 'error');
      }
    })
    .catch(function() {
      btn.disabled = false;
      btn.classList.remove('opacity-50');
      showToast('Error de conexión. Intenta de nuevo.', 'error');
    });
}

// --- Tab Documentos ---
function loadAdminDocumentos() {
  const list = document.getElementById('configDocList');
  list.innerHTML = '<p class="text-xs text-gray-400 text-center py-4">Cargando...</p>';
  adminFetch('getAllDocumentos', {})
    .then(function(response) {
      if (Array.isArray(response)) {
        renderAdminDocumentos(response);
      } else {
        list.innerHTML = '<p class="text-xs text-red-500 text-center py-4">' + escapeHtml(response.message || 'Error al cargar documentos.') + '</p>';
      }
    })
    .catch(function() {
      list.innerHTML = '<p class="text-xs text-red-500 text-center py-4">Error de conexión.</p>';
    });
}

function renderAdminDocumentos(items) {
  window._adminDocs = items;
  const list = document.getElementById('configDocList');

  const categorias = Array.from(new Set(items.map(function(i) { return i.CATEGORIA; }).filter(Boolean)));
  const datalist = document.getElementById('configCategoriasList');
  if (datalist) datalist.innerHTML = categorias.map(function(c) { return '<option value="' + escapeHtml(c) + '">'; }).join('');

  if (!items.length) {
    list.innerHTML = '<p class="text-xs text-gray-400 text-center py-4">No hay documentos todavía.</p>';
    return;
  }

  list.innerHTML = items.map(function(item, idx) {
    const estado = String(item.ESTADO || '').toLowerCase().trim();
    const badge = estado === 'activo'
      ? '<span class="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">Activo</span>'
      : '<span class="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">Inactivo</span>';
    return (
      '<div class="flex items-center justify-between gap-2 p-2.5 bg-gray-50 rounded-lg border border-gray-100">' +
        '<div class="min-w-0 flex-1">' +
          '<p class="text-sm font-bold text-aesa-dark truncate">' + escapeHtml(item.TITULO || '(Sin título)') + '</p>' +
          '<p class="text-[11px] text-gray-400 truncate flex items-center gap-1">' + escapeHtml(item.CATEGORIA || '') + badge + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-1 shrink-0">' +
          '<button onclick="openDocumentoForm(' + idx + ')" class="text-gray-400 hover:text-aesa-blue p-1.5 rounded-full hover:bg-blue-50"><span class="material-icons text-base">edit</span></button>' +
          '<button onclick="deleteDocumentoConfirm(\'' + String(item.ID).replace(/'/g, "\\'") + '\')" class="text-gray-400 hover:text-red-600 p-1.5 rounded-full hover:bg-red-50"><span class="material-icons text-base">delete</span></button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

function openDocumentoForm(idx) {
  const wrap = document.getElementById('configDocFormWrap');
  wrap.classList.remove('hidden');
  const doc = (idx !== null && idx !== undefined && window._adminDocs) ? window._adminDocs[idx] : null;

  document.getElementById('docFormId').value = doc ? doc.ID : '';
  document.getElementById('docFormTitulo').value = doc ? (doc.TITULO || '') : '';
  document.getElementById('docFormDescCorta').value = doc ? (doc.DESCRIPCION_CORTA || '') : '';
  document.getElementById('docFormDescLarga').value = doc ? (doc.DESCRIPCION_LARGA || '') : '';
  document.getElementById('docFormCategoria').value = doc ? (doc.CATEGORIA || '') : '';
  document.getElementById('docFormFecha').value = doc && doc.FECHA ? toDateInputValue(doc.FECHA) : '';
  document.getElementById('docFormLinkFoto').value = doc ? (doc.LINK_FOTO || '') : '';
  document.getElementById('docFormLinkInfo').value = doc ? (doc.LINK_INFORMACION || '') : '';
  document.getElementById('docFormOrden').value = doc ? (doc.ORDEN || 0) : 0;
  document.getElementById('docFormEstado').value = (doc && String(doc.ESTADO || '').toLowerCase() === 'inactivo') ? 'inactivo' : 'activo';

  wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeDocumentoForm() {
  document.getElementById('configDocFormWrap').classList.add('hidden');
}

function saveDocumentoForm() {
  const titulo = document.getElementById('docFormTitulo').value.trim();
  if (!titulo) {
    showToast('El título es obligatorio.', 'warning');
    return;
  }
  const payload = {
    ID: document.getElementById('docFormId').value || '',
    TITULO: titulo,
    DESCRIPCION_CORTA: document.getElementById('docFormDescCorta').value.trim(),
    DESCRIPCION_LARGA: document.getElementById('docFormDescLarga').value.trim(),
    CATEGORIA: document.getElementById('docFormCategoria').value.trim() || 'Otros',
    FECHA: document.getElementById('docFormFecha').value || new Date().toISOString(),
    LINK_FOTO: document.getElementById('docFormLinkFoto').value.trim(),
    LINK_INFORMACION: document.getElementById('docFormLinkInfo').value.trim(),
    ORDEN: Number(document.getElementById('docFormOrden').value) || 0,
    ESTADO: document.getElementById('docFormEstado').value
  };

  adminFetch('saveDocumento', payload)
    .then(function(response) {
      if (response.status === 'success') {
        showToast('Documento guardado correctamente.', 'success');
        closeDocumentoForm();
        loadAdminDocumentos();
        refreshPublicData();
      } else {
        showToast('Error al guardar: ' + (response.message || ''), 'error');
      }
    })
    .catch(function() {
      showToast('Error de conexión. Intenta de nuevo.', 'error');
    });
}

function deleteDocumentoConfirm(id) {
  if (!confirm('¿Eliminar este documento? Esta acción no se puede deshacer.')) return;
  adminFetch('deleteDocumento', { ID: id })
    .then(function(response) {
      if (response.status === 'success') {
        showToast('Documento eliminado.', 'success');
        loadAdminDocumentos();
        refreshPublicData();
      } else {
        showToast('Error al eliminar: ' + (response.message || ''), 'error');
      }
    })
    .catch(function() {
      showToast('Error de conexión. Intenta de nuevo.', 'error');
    });
}

// --- Tab Accesos Directos ---
function loadAdminDirectos() {
  const list = document.getElementById('configDirList');
  list.innerHTML = '<p class="text-xs text-gray-400 text-center py-4">Cargando...</p>';
  adminFetch('getAllDirectos', {})
    .then(function(response) {
      if (Array.isArray(response)) {
        renderAdminDirectos(response);
      } else {
        list.innerHTML = '<p class="text-xs text-red-500 text-center py-4">' + escapeHtml(response.message || 'Error al cargar.') + '</p>';
      }
    })
    .catch(function() {
      list.innerHTML = '<p class="text-xs text-red-500 text-center py-4">Error de conexión.</p>';
    });
}

function renderAdminDirectos(items) {
  window._adminDirectos = items;
  const list = document.getElementById('configDirList');

  if (!items.length) {
    list.innerHTML = '<p class="text-xs text-gray-400 text-center py-4">No hay accesos directos todavía.</p>';
    return;
  }

  list.innerHTML = items.map(function(item, idx) {
    return (
      '<div class="flex items-center justify-between gap-2 p-2.5 bg-gray-50 rounded-lg border border-gray-100">' +
        '<div class="min-w-0 flex-1">' +
          '<p class="text-sm font-bold text-aesa-dark truncate">' + escapeHtml(item.TITULO || '(Sin título)') + '</p>' +
          '<p class="text-[11px] text-gray-400 truncate">' + escapeHtml(item.LINK || '') + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-1 shrink-0">' +
          '<button onclick="openDirectoForm(' + idx + ')" class="text-gray-400 hover:text-aesa-blue p-1.5 rounded-full hover:bg-blue-50"><span class="material-icons text-base">edit</span></button>' +
          '<button onclick="deleteDirectoConfirm(\'' + String(item.ID).replace(/'/g, "\\'") + '\')" class="text-gray-400 hover:text-red-600 p-1.5 rounded-full hover:bg-red-50"><span class="material-icons text-base">delete</span></button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

function openDirectoForm(idx) {
  const wrap = document.getElementById('configDirFormWrap');
  wrap.classList.remove('hidden');
  const item = (idx !== null && idx !== undefined && window._adminDirectos) ? window._adminDirectos[idx] : null;

  document.getElementById('dirFormId').value = item ? item.ID : '';
  document.getElementById('dirFormTitulo').value = item ? (item.TITULO || '') : '';
  document.getElementById('dirFormLink').value = item ? (item.LINK || '') : '';
  document.getElementById('dirFormOrden').value = item ? (item.ORDEN || 0) : 0;

  wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeDirectoForm() {
  document.getElementById('configDirFormWrap').classList.add('hidden');
}

function saveDirectoForm() {
  const titulo = document.getElementById('dirFormTitulo').value.trim();
  const link = document.getElementById('dirFormLink').value.trim();
  if (!titulo || !link) {
    showToast('Título y link son obligatorios.', 'warning');
    return;
  }
  const payload = {
    ID: document.getElementById('dirFormId').value || '',
    TITULO: titulo,
    LINK: link,
    ORDEN: Number(document.getElementById('dirFormOrden').value) || 0
  };

  adminFetch('saveDirecto', payload)
    .then(function(response) {
      if (response.status === 'success') {
        showToast('Acceso directo guardado.', 'success');
        closeDirectoForm();
        loadAdminDirectos();
        loadDirectos();
      } else {
        showToast('Error al guardar: ' + (response.message || ''), 'error');
      }
    })
    .catch(function() {
      showToast('Error de conexión. Intenta de nuevo.', 'error');
    });
}

function deleteDirectoConfirm(id) {
  if (!confirm('¿Eliminar este acceso directo?')) return;
  adminFetch('deleteDirecto', { ID: id })
    .then(function(response) {
      if (response.status === 'success') {
        showToast('Acceso directo eliminado.', 'success');
        loadAdminDirectos();
        loadDirectos();
      } else {
        showToast('Error al eliminar: ' + (response.message || ''), 'error');
      }
    })
    .catch(function() {
      showToast('Error de conexión. Intenta de nuevo.', 'error');
    });
}
