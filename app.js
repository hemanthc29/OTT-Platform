/**
 * FlixWave - Core Application Logic
 * Implements Routing, View Renderers, Event Handling, and Local Storage Persistence.
 */

// Global State
const state = {
    myList: JSON.parse(localStorage.getItem('flixwave_mylist')) || [],
    continueWatching: JSON.parse(localStorage.getItem('flixwave_continue')) || [],
    currentTheme: localStorage.getItem('flixwave_theme') || 'dark',
    heroIndex: 0,
    heroTimer: null,
};

// ==========================================================================
// Routing Framework
// ==========================================================================

const routes = {
    '#/': renderHome,
    '#/movies': renderMovies,
    '#/tv-shows': renderTVShows,
    '#/categories': renderCategories,
    '#/my-list': renderMyList,
    '#/search': renderSearch,
    '#/details': renderDetails,
    '#/about': renderAbout,
    '#/contact': renderContact,
};

function parseHash() {
    const hash = window.location.hash || '#/';
    
    // Check if query parameters exist: e.g. #/search?q=space or #/movies?genre=Sci-Fi
    const queryIndex = hash.indexOf('?');
    let path = hash;
    let queryParams = {};
    
    if (queryIndex !== -1) {
        path = hash.substring(0, queryIndex);
        const queryString = hash.substring(queryIndex + 1);
        const pairs = queryString.split('&');
        for (const pair of pairs) {
            const [key, value] = pair.split('=');
            if (key) {
                queryParams[decodeURIComponent(key)] = decodeURIComponent(value || '');
            }
        }
    }
    
    // Check for parameterized paths: e.g., #/details/m1 -> path becomes #/details, param becomes m1
    // Split the path by '/' and analyze structure
    const segments = path.split('/');
    let param = null;
    if (segments.length > 2 && segments[1] === 'details') {
        path = '#/details';
        param = segments[2];
    }
    
    return { path, param, queryParams };
}

function router() {
    // Trigger top loading bar
    const loadingBar = document.getElementById('loading-bar');
    if (loadingBar) {
        loadingBar.style.width = '30%';
    }

    const { path, param, queryParams } = parseHash();
    
    // Close mobile drawer on route change
    const drawer = document.getElementById('mobile-drawer');
    const menuIcon = document.querySelector('.menu-open-icon');
    const closeIcon = document.querySelector('.menu-close-icon');
    if (drawer && drawer.classList.contains('open')) {
        drawer.classList.remove('open');
        if (menuIcon && closeIcon) {
            menuIcon.style.display = 'block';
            closeIcon.style.display = 'none';
        }
    }

    // Highlight active nav links
    updateActiveNavLinks(path);

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Clean up sliders or intervals from previous view
    if (state.heroTimer) {
        clearInterval(state.heroTimer);
        state.heroTimer = null;
    }

    // Match route
    const renderFunc = routes[path];
    const appContainer = document.getElementById('app-content');
    
    if (renderFunc) {
        // Complete the loading animation
        setTimeout(() => {
            if (loadingBar) loadingBar.style.width = '100%';
            renderFunc(appContainer, param, queryParams);
            setTimeout(() => {
                if (loadingBar) loadingBar.style.width = '0%';
            }, 300);
        }, 150);
    } else {
        // Fallback to Home
        window.location.hash = '#/';
    }
}

function updateActiveNavLinks(currentPath) {
    const desktopLinks = document.querySelectorAll('.nav-link');
    const mobileLinks = document.querySelectorAll('.mobile-nav-link');
    
    const pathName = currentPath.substring(2) || 'home';
    
    const highlight = (links) => {
        links.forEach(link => {
            const routeAttr = link.getAttribute('data-route');
            if (routeAttr === pathName || (pathName === '' && routeAttr === 'home')) {
                link.classList.add('active');
            } else {
                link.classList.remove('active');
            }
        });
    };

    highlight(desktopLinks);
    highlight(mobileLinks);
}

// ==========================================================================
// Local Storage Handlers
// ==========================================================================

function toggleMyList(id) {
    const index = state.myList.indexOf(id);
    if (index === -1) {
        state.myList.push(id);
    } else {
        state.myList.splice(index, 1);
    }
    localStorage.setItem('flixwave_mylist', JSON.stringify(state.myList));
    
    // Dispatch global event or trigger local updates
    document.dispatchEvent(new CustomEvent('mylist-updated', { detail: { id } }));
}

function addToContinueWatching(id) {
    // Check if already in continue watching
    const existsIndex = state.continueWatching.findIndex(item => item.id === id);
    const itemData = window.MOVIE_DATA.find(m => m.id === id);
    if (!itemData) return;
    
    const watchItem = {
        id: id,
        timestamp: Date.now(),
        // Mock progress between 10% and 90% for realistic visualization
        progress: existsIndex !== -1 ? state.continueWatching[existsIndex].progress : Math.floor(Math.random() * 60) + 15 
    };

    if (existsIndex !== -1) {
        state.continueWatching.splice(existsIndex, 1);
    }
    
    // Add to beginning of array
    state.continueWatching.unshift(watchItem);
    
    // Limit to 6 items
    if (state.continueWatching.length > 6) {
        state.continueWatching.pop();
    }
    
    localStorage.setItem('flixwave_continue', JSON.stringify(state.continueWatching));
}

function removeFromContinueWatching(id) {
    state.continueWatching = state.continueWatching.filter(item => item.id !== id);
    localStorage.setItem('flixwave_continue', JSON.stringify(state.continueWatching));
    document.dispatchEvent(new CustomEvent('continue-updated'));
}

// ==========================================================================
// Shared HTML Render Helpers
// ==========================================================================

function createMovieCard(item) {
    const isInList = state.myList.includes(item.id);
    const heartClass = isInList ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
    const heartStyle = isInList ? 'color: var(--accent-color);' : '';
    
    return `
        <div class="movie-card" data-id="${item.id}">
            <img class="card-poster lazy-image" src="https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=10&auto=format&fit=crop" data-src="${item.poster}" alt="${item.title}">
            <div class="card-overlay">
                <div class="card-info">
                    <h4 class="card-title">${item.title}</h4>
                    <div class="card-metadata">
                        <span class="badge badge-rating"><i class="fa-solid fa-star"></i> ${item.rating}</span>
                        <span class="card-year">${item.year}</span>
                        <span class="card-duration">${item.duration}</span>
                    </div>
                    <div class="card-genres">${item.genres.slice(0, 2).join(' • ')}</div>
                    <div class="card-actions">
                        <button class="btn-circle btn-play-trailer" data-trailer="${item.trailer}" data-id="${item.id}" title="Play Trailer">
                            <i class="fa-solid fa-play"></i>
                        </button>
                        <button class="btn-circle btn-mylist" data-id="${item.id}" title="${isInList ? 'Remove from My List' : 'Add to My List'}">
                            <i class="${heartClass}" style="${heartStyle}"></i>
                        </button>
                        <a href="#/details/${item.id}" class="btn-circle" title="View Details">
                            <i class="fa-solid fa-info"></i>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function applyLazyLoading() {
    const images = document.querySelectorAll('.lazy-image');
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.src = img.getAttribute('data-src');
                    img.classList.remove('lazy-image');
                    observer.unobserve(img);
                }
            });
        });
        images.forEach(img => observer.observe(img));
    } else {
        // Fallback
        images.forEach(img => {
            img.src = img.getAttribute('data-src');
        });
    }
}

function initSliderScrollControls() {
    const sliders = document.querySelectorAll('.row-slider');
    sliders.forEach(slider => {
        const leftBtn = slider.parentElement.querySelector('.slider-arrow-left');
        const rightBtn = slider.parentElement.querySelector('.slider-arrow-right');
        
        if (leftBtn && rightBtn) {
            // Click scroll offset
            leftBtn.addEventListener('click', () => {
                slider.scrollBy({ left: -slider.clientWidth * 0.75, behavior: 'smooth' });
            });
            rightBtn.addEventListener('click', () => {
                slider.scrollBy({ left: slider.clientWidth * 0.75, behavior: 'smooth' });
            });
            
            // Toggle arrow visibility depending on scroll position
            const checkScroll = () => {
                const isAtStart = slider.scrollLeft <= 5;
                const isAtEnd = slider.scrollLeft + slider.clientWidth >= slider.scrollWidth - 5;
                
                leftBtn.style.opacity = isAtStart ? '0' : '1';
                leftBtn.style.pointerEvents = isAtStart ? 'none' : 'auto';
                
                rightBtn.style.opacity = isAtEnd ? '0' : '1';
                rightBtn.style.pointerEvents = isAtEnd ? 'none' : 'auto';
            };
            
            slider.addEventListener('scroll', checkScroll);
            window.addEventListener('resize', checkScroll);
            setTimeout(checkScroll, 100); // Check initial scroll state
        }
    });
}

// ==========================================================================
// View: Home Page Renderer
// ==========================================================================

function renderHome(container) {
    const trending = window.MOVIE_DATA.filter(item => item.isTrending);
    const popular = window.MOVIE_DATA.filter(item => item.isPopular);
    const recommended = window.MOVIE_DATA.filter(item => item.isRecommended);
    
    // Featured Hero banner slider items (select 4 top rating trending movies)
    const featuredList = trending.slice(0, 4);

    let continueWatchingHTML = '';
    if (state.continueWatching.length > 0) {
        continueWatchingHTML = `
            <section class="row-section container" id="continue-section">
                <div class="row-header">
                    <h2 class="row-title">Continue Watching</h2>
                </div>
                <div class="slider-container-wrapper">
                    <button class="btn-circle slider-arrow slider-arrow-left" aria-label="Scroll Left"><i class="fa-solid fa-chevron-left"></i></button>
                    <button class="btn-circle slider-arrow slider-arrow-right" aria-label="Scroll Right"><i class="fa-solid fa-chevron-right"></i></button>
                    <div class="row-slider">
                        ${state.continueWatching.map(watchItem => {
                            const movie = window.MOVIE_DATA.find(m => m.id === watchItem.id);
                            if (!movie) return '';
                            return `
                                <div class="movie-card" data-id="${movie.id}">
                                    <img class="card-poster lazy-image" src="https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=10&auto=format&fit=crop" data-src="${movie.poster}" alt="${movie.title}">
                                    <div style="position: absolute; bottom: 0; left: 0; width: 100%; height: 4px; background: rgba(255,255,255,0.2); z-index: 3;">
                                        <div style="width: ${watchItem.progress}%; height: 100%; background: var(--accent-gradient);"></div>
                                    </div>
                                    <div class="card-overlay">
                                        <button class="btn-circle btn-remove-continue" data-id="${movie.id}" style="position: absolute; top: 10px; right: 10px; z-index: 10; width: 28px; height: 28px; font-size: 0.75rem;" title="Remove from list">
                                            <i class="fa-solid fa-xmark"></i>
                                        </button>
                                        <div class="card-info">
                                            <h4 class="card-title">${movie.title}</h4>
                                            <div class="card-metadata">
                                                <span class="badge badge-rating"><i class="fa-solid fa-star"></i> ${movie.rating}</span>
                                                <span>${watchItem.progress}% complete</span>
                                            </div>
                                            <div class="card-actions">
                                                <button class="btn-circle btn-play-trailer" data-trailer="${movie.trailer}" data-id="${movie.id}">
                                                    <i class="fa-solid fa-play"></i>
                                                </button>
                                                <a href="#/details/${movie.id}" class="btn-circle"><i class="fa-solid fa-info"></i></a>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            </section>
        `;
    }

    container.innerHTML = `
        <!-- Hero Slider Banner -->
        <section class="hero-slider" id="hero-slider">
            ${featuredList.map((item, index) => `
                <div class="hero-slide ${index === 0 ? 'active' : ''}" data-index="${index}">
                    <div class="hero-backdrop">
                        <img src="${item.banner}" alt="${item.title}">
                    </div>
                    <div class="hero-overlay-dark"></div>
                    <div class="hero-content">
                        <span class="badge badge-rating" style="align-self: flex-start; background-color: var(--accent-color); color: white;">
                            <i class="fa-solid fa-fire"></i> FEATURED ${item.type === 'movie' ? 'MOVIE' : 'TV SHOW'}
                        </span>
                        <h1 class="hero-title">${item.title}</h1>
                        <div class="hero-meta">
                            <span class="badge badge-rating"><i class="fa-solid fa-star"></i> ${item.rating}</span>
                            <span class="badge badge-year">${item.year}</span>
                            <span>${item.duration}</span>
                            <span>${item.genres.join(', ')}</span>
                        </div>
                        <p class="hero-description">${item.description}</p>
                        <div class="hero-actions-btns">
                            <button class="btn btn-primary btn-play-trailer" data-trailer="${item.trailer}" data-id="${item.id}">
                                <i class="fa-solid fa-play"></i> Play Trailer
                            </button>
                            <button class="btn btn-secondary btn-mylist" data-id="${item.id}">
                                <i class="${state.myList.includes(item.id) ? 'fa-solid' : 'fa-regular'} fa-heart"></i> My List
                            </button>
                            <a href="#/details/${item.id}" class="btn btn-secondary">
                                <i class="fa-solid fa-circle-info"></i> Details
                            </a>
                        </div>
                    </div>
                </div>
            `).join('')}
            
            <!-- Slide Navigation Dots -->
            <div class="slider-dots">
                ${featuredList.map((_, index) => `
                    <button class="slider-dot ${index === 0 ? 'active' : ''}" data-index="${index}" aria-label="Go to slide ${index + 1}"></button>
                `).join('')}
            </div>
        </section>

        <!-- Continue Watching (Dynamic) -->
        ${continueWatchingHTML}

        <!-- Trending Rail -->
        <section class="row-section container">
            <div class="row-header">
                <h2 class="row-title">Trending Now</h2>
                <a href="#/movies?sort=rating" class="row-see-all">See All <i class="fa-solid fa-chevron-right"></i></a>
            </div>
            <div class="slider-container-wrapper">
                <button class="btn-circle slider-arrow slider-arrow-left" aria-label="Scroll Left"><i class="fa-solid fa-chevron-left"></i></button>
                <button class="btn-circle slider-arrow slider-arrow-right" aria-label="Scroll Right"><i class="fa-solid fa-chevron-right"></i></button>
                <div class="row-slider">
                    ${trending.map(createMovieCard).join('')}
                </div>
            </div>
        </section>

        <!-- Popular Rail -->
        <section class="row-section container">
            <div class="row-header">
                <h2 class="row-title">Popular Releases</h2>
                <a href="#/movies?sort=year" class="row-see-all">See All <i class="fa-solid fa-chevron-right"></i></a>
            </div>
            <div class="slider-container-wrapper">
                <button class="btn-circle slider-arrow slider-arrow-left" aria-label="Scroll Left"><i class="fa-solid fa-chevron-left"></i></button>
                <button class="btn-circle slider-arrow slider-arrow-right" aria-label="Scroll Right"><i class="fa-solid fa-chevron-right"></i></button>
                <div class="row-slider">
                    ${popular.map(createMovieCard).join('')}
                </div>
            </div>
        </section>

        <!-- Recommended Rail -->
        <section class="row-section container" style="margin-bottom: 2rem;">
            <div class="row-header">
                <h2 class="row-title">Recommended For You</h2>
            </div>
            <div class="slider-container-wrapper">
                <button class="btn-circle slider-arrow slider-arrow-left" aria-label="Scroll Left"><i class="fa-solid fa-chevron-left"></i></button>
                <button class="btn-circle slider-arrow slider-arrow-right" aria-label="Scroll Right"><i class="fa-solid fa-chevron-right"></i></button>
                <div class="row-slider">
                    ${recommended.map(createMovieCard).join('')}
                </div>
            </div>
        </section>
    `;

    // Initialize interactive helpers
    applyLazyLoading();
    initSliderScrollControls();
    initHeroBannerCarousel(featuredList.length);
}

function initHeroBannerCarousel(slideCount) {
    const slides = document.querySelectorAll('.hero-slide');
    const dots = document.querySelectorAll('.slider-dot');
    const heroSection = document.getElementById('hero-slider');
    state.heroIndex = 0;

    const showSlide = (index) => {
        slides.forEach(slide => slide.classList.remove('active'));
        dots.forEach(dot => dot.classList.remove('active'));
        
        slides[index].classList.add('active');
        dots[index].classList.add('active');
        state.heroIndex = index;
    };

    const nextSlide = () => {
        let index = state.heroIndex + 1;
        if (index >= slideCount) index = 0;
        showSlide(index);
    };

    // Auto play interval
    state.heroTimer = setInterval(nextSlide, 5000);

    // Pause on hover
    if (heroSection) {
        heroSection.addEventListener('mouseenter', () => {
            clearInterval(state.heroTimer);
        });
        heroSection.addEventListener('mouseleave', () => {
            state.heroTimer = setInterval(nextSlide, 5000);
        });
    }

    // Dot navigation
    dots.forEach(dot => {
        dot.addEventListener('click', (e) => {
            const index = parseInt(e.target.getAttribute('data-index'));
            showSlide(index);
        });
    });
}

// ==========================================================================
// View: Movies / TV Shows Listing Page Renderers
// ==========================================================================

function renderMovies(container, param, queryParams) {
    renderFilteredGrid(container, 'movie', 'Explore Movies', queryParams);
}

function renderTVShows(container, param, queryParams) {
    renderFilteredGrid(container, 'tv', 'Explore TV Shows', queryParams);
}

function renderFilteredGrid(container, contentType, pageTitle, queryParams) {
    // Read parameters
    const initialGenre = queryParams.genre || 'all';
    const initialSort = queryParams.sort || 'default';
    
    // Extract unique genres for selector dropdown
    const allFilteredItems = window.MOVIE_DATA.filter(item => item.type === contentType);
    const genreSet = new Set();
    allFilteredItems.forEach(item => item.genres.forEach(g => genreSet.add(g)));
    const genreList = Array.from(genreSet).sort();

    // Renders structural shell
    container.innerHTML = `
        <div class="container view-header">
            <h1 class="view-title-main">${pageTitle}</h1>
            <p class="view-subtitle">Browse through our library of top rated ${contentType === 'movie' ? 'cinematic films' : 'television shows'}.</p>
            
            <div class="filter-bar">
                <div class="filter-group">
                    <label class="form-label" style="margin-bottom: 0;">Genre:</label>
                    <select class="filter-select" id="genre-filter">
                        <option value="all">All Genres</option>
                        ${genreList.map(g => `<option value="${g}" ${g === initialGenre ? 'selected' : ''}>${g}</option>`).join('')}
                    </select>
                </div>
                
                <div class="filter-group">
                    <label class="form-label" style="margin-bottom: 0;">Sort By:</label>
                    <select class="filter-select" id="sort-filter">
                        <option value="default" ${initialSort === 'default' ? 'selected' : ''}>Recommended</option>
                        <option value="rating" ${initialSort === 'rating' ? 'selected' : ''}>Rating (Highest First)</option>
                        <option value="year" ${initialSort === 'year' ? 'selected' : ''}>Release Year (Newest First)</option>
                    </select>
                </div>
            </div>
            
            <div class="grid-layout" id="grid-content">
                <!-- Cards will render here -->
            </div>
        </div>
    `;

    const genreSelect = document.getElementById('genre-filter');
    const sortSelect = document.getElementById('sort-filter');
    const gridContent = document.getElementById('grid-content');

    const updateGrid = () => {
        const genre = genreSelect.value;
        const sort = sortSelect.value;
        
        // Filter data
        let filtered = window.MOVIE_DATA.filter(item => item.type === contentType);
        if (genre !== 'all') {
            filtered = filtered.filter(item => item.genres.includes(genre));
        }

        // Sort data
        if (sort === 'rating') {
            filtered.sort((a, b) => b.rating - a.rating);
        } else if (sort === 'year') {
            filtered.sort((a, b) => b.year - a.year);
        }

        // Render cards
        if (filtered.length > 0) {
            gridContent.innerHTML = filtered.map(createMovieCard).join('');
            applyLazyLoading();
        } else {
            gridContent.innerHTML = `
                <div style="grid-column: 1 / -1;">
                    <div class="empty-state">
                        <i class="fa-solid fa-video-slash empty-state-icon"></i>
                        <h3>No results found</h3>
                        <p>No content matches the selected filters. Try broadening your selection.</p>
                    </div>
                </div>
            `;
        }
        
        // Sync URL hash state without triggering reload router
        const hash = window.location.hash.split('?')[0];
        const newParams = [];
        if (genre !== 'all') newParams.push(`genre=${encodeURIComponent(genre)}`);
        if (sort !== 'default') newParams.push(`sort=${encodeURIComponent(sort)}`);
        const queryStr = newParams.length > 0 ? '?' + newParams.join('&') : '';
        
        history.replaceState(null, '', hash + queryStr);
    };

    genreSelect.addEventListener('change', updateGrid);
    sortSelect.addEventListener('change', updateGrid);
    
    // Initial run
    updateGrid();
}

// ==========================================================================
// View: Browse Categories Page Renderer
// ==========================================================================

function renderCategories(container) {
    const genres = [
        { name: 'Action', class: 'cat-action', icon: 'fa-burst', img: 'https://images.unsplash.com/photo-1533928298208-27ff66555d8d?w=400&auto=format&fit=crop' },
        { name: 'Sci-Fi', class: 'cat-scifi', icon: 'fa-user-astronaut', img: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&auto=format&fit=crop' },
        { name: 'Drama', class: 'cat-drama', icon: 'fa-masks-theater', img: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=400&auto=format&fit=crop' },
        { name: 'Comedy', class: 'cat-comedy', icon: 'fa-face-laugh-squint', img: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=400&auto=format&fit=crop' },
        { name: 'Horror', class: 'cat-horror', icon: 'fa-ghost', img: 'https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=400&auto=format&fit=crop' },
        { name: 'Romance', class: 'cat-romance', icon: 'fa-heart', img: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=400&auto=format&fit=crop' },
    ];

    container.innerHTML = `
        <div class="container view-header">
            <h1 class="view-title-main">Browse Categories</h1>
            <p class="view-subtitle">Select your favorite genre to view matching movies and TV shows.</p>
            
            <div class="categories-grid">
                ${genres.map(genre => {
                    const count = window.MOVIE_DATA.filter(item => item.genres.includes(genre.name)).length;
                    return `
                        <div class="category-card ${genre.class}" onclick="window.location.hash = '#/movies?genre=${genre.name}'">
                            <img class="category-card-bg lazy-image" src="https://images.unsplash.com/photo-1594909122845-11baa439b7bf?w=10&auto=format&fit=crop" data-src="${genre.img}" alt="${genre.name}">
                            <div class="category-card-overlay">
                                <i class="fa-solid ${genre.icon}" style="font-size: 2rem; color: rgba(255,255,255,0.85);"></i>
                                <div>
                                    <h3 class="category-title">${genre.name}</h3>
                                    <span class="category-count">${count} Titles</span>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;
    applyLazyLoading();
}

// ==========================================================================
// View: My List Page Renderer
// ==========================================================================

function renderMyList(container) {
    const listItems = window.MOVIE_DATA.filter(item => state.myList.includes(item.id));

    container.innerHTML = `
        <div class="container view-header">
            <h1 class="view-title-main">My List</h1>
            <p class="view-subtitle">Your personalized watchlist. Save titles here to watch them later.</p>
            
            <div class="grid-layout" id="mylist-content">
                <!-- Content will inject here -->
            </div>
        </div>
    `;

    const mylistContent = document.getElementById('mylist-content');
    
    const updateMyListGrid = () => {
        const activeItems = window.MOVIE_DATA.filter(item => state.myList.includes(item.id));
        if (activeItems.length > 0) {
            mylistContent.innerHTML = activeItems.map(createMovieCard).join('');
            applyLazyLoading();
        } else {
            mylistContent.innerHTML = `
                <div style="grid-column: 1 / -1;">
                    <div class="empty-state">
                        <i class="fa-solid fa-heart-crack empty-state-icon"></i>
                        <h3>Your list is empty</h3>
                        <p>Explore titles on the homepage or movies page and add them to your collection!</p>
                        <a href="#/" class="btn btn-primary" style="margin-top: 0.5rem;"><i class="fa-solid fa-house"></i> Browse Home</a>
                    </div>
                </div>
            `;
        }
    };

    // Attach custom event listener to handle updates dynamically
    const updateHandler = () => {
        updateMyListGrid();
    };
    
    document.addEventListener('mylist-updated', updateHandler);
    
    // Store reference on element to clean up
    mylistContent._cleanup = () => {
        document.removeEventListener('mylist-updated', updateHandler);
    };

    updateMyListGrid();
}

// ==========================================================================
// View: Search Results Page Renderer
// ==========================================================================

function renderSearch(container, param, queryParams) {
    const query = queryParams.q || '';

    container.innerHTML = `
        <div class="container view-header">
            <h1 class="view-title-main">Search Results</h1>
            <p class="view-subtitle" id="search-results-meta">Searching for "${query}"...</p>
            
            <div class="grid-layout" id="search-content">
                <!-- Content will inject here -->
            </div>
        </div>
    `;

    const searchContent = document.getElementById('search-content');
    const resultsMeta = document.getElementById('search-results-meta');

    if (!query.trim()) {
        resultsMeta.textContent = 'Please enter a search query in the search bar.';
        searchContent.innerHTML = `
            <div style="grid-column: 1 / -1;">
                <div class="empty-state">
                    <i class="fa-solid fa-magnifying-glass empty-state-icon"></i>
                    <h3>Let's search for something</h3>
                    <p>Enter names of movies, series, genres, or cast members to find relevant results.</p>
                </div>
            </div>
        `;
        return;
    }

    const lowercaseQuery = query.toLowerCase();
    const matches = window.MOVIE_DATA.filter(item => {
        const matchesTitle = item.title.toLowerCase().includes(lowercaseQuery);
        const matchesCast = item.cast.some(actor => actor.toLowerCase().includes(lowercaseQuery));
        const matchesGenre = item.genres.some(genre => genre.toLowerCase().includes(lowercaseQuery));
        return matchesTitle || matchesCast || matchesGenre;
    });

    resultsMeta.innerHTML = `Found <strong>${matches.length}</strong> matching titles for "<strong>${query}</strong>"`;

    if (matches.length > 0) {
        searchContent.innerHTML = matches.map(createMovieCard).join('');
        applyLazyLoading();
    } else {
        // Recommendations list of popular titles
        const recommendations = window.MOVIE_DATA.filter(item => item.isPopular).slice(0, 4);
        searchContent.innerHTML = `
            <div style="grid-column: 1 / -1;">
                <div class="empty-state" style="margin-bottom: 2rem;">
                    <i class="fa-solid fa-triangle-exclamation empty-state-icon"></i>
                    <h3>No matches found</h3>
                    <p>Double check spelling, or try searching generic terms like "Sci-Fi" or "Action".</p>
                </div>
                
                <h3 style="margin-top: 3rem; margin-bottom: 1rem; font-family: var(--font-heading);">Popular Recommendations</h3>
                <div class="grid-layout" style="padding-top: 0;">
                    ${recommendations.map(createMovieCard).join('')}
                </div>
            </div>
        `;
        applyLazyLoading();
    }
}

// ==========================================================================
// View: Movie Details Page Renderer
// ==========================================================================

function renderDetails(container, id) {
    const movie = window.MOVIE_DATA.find(item => item.id === id);
    
    if (!movie) {
        container.innerHTML = `
            <div class="container view-header">
                <div class="empty-state">
                    <i class="fa-solid fa-triangle-exclamation empty-state-icon"></i>
                    <h3>Title not found</h3>
                    <p>The page you are looking for does not exist or may have been removed.</p>
                    <a href="#/" class="btn btn-primary">Go to Home</a>
                </div>
            </div>
        `;
        return;
    }

    // Recommendation logic: find items with matching genres, excluding self, sorted by rating
    const recommended = window.MOVIE_DATA
        .filter(item => item.id !== movie.id && item.genres.some(g => movie.genres.includes(g)))
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 6);

    const isInList = state.myList.includes(movie.id);

    container.innerHTML = `
        <div class="details-hero">
            <div class="details-hero-backdrop">
                <img src="${movie.banner}" alt="${movie.title}">
            </div>
            <div class="details-hero-overlay"></div>
            
            <div class="container details-hero-content">
                <div class="details-poster">
                    <img src="${movie.poster}" alt="${movie.title}">
                </div>
                <div class="details-info">
                    <h1 class="details-title">${movie.title}</h1>
                    <div class="details-meta">
                        <span class="rating-stars">
                            <i class="fa-solid fa-star"></i>
                            <strong>${movie.rating}</strong>/10
                        </span>
                        <span class="badge badge-year">${movie.year}</span>
                        <span class="badge badge-year">${movie.duration}</span>
                        <span class="badge badge-rating">${movie.type === 'movie' ? 'Movie' : 'TV Series'}</span>
                    </div>
                    
                    <div class="details-meta">
                        ${movie.genres.map(g => `<span class="badge badge-genre" onclick="window.location.hash = '#/movies?genre=${g}'" style="cursor:pointer">${g}</span>`).join('')}
                    </div>
                    
                    <p class="details-overview">${movie.description}</p>
                    <p class="details-cast"><strong>Starring:</strong> ${movie.cast.join(', ')}</p>
                    
                    <div class="details-actions">
                        <button class="btn btn-primary btn-play-trailer" data-trailer="${movie.trailer}" data-id="${movie.id}">
                            <i class="fa-solid fa-play"></i> Watch Trailer
                        </button>
                        <button class="btn btn-secondary btn-mylist-details" data-id="${movie.id}">
                            <i class="${isInList ? 'fa-solid' : 'fa-regular'} fa-heart" ${isInList ? 'style="color:var(--accent-color)"' : ''}></i> 
                            <span>${isInList ? 'Remove from List' : 'Add to My List'}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- More Like This Grid -->
        <section class="container row-section" style="margin-top: 2rem;">
            <div class="row-header">
                <h2 class="row-title">More Like This</h2>
            </div>
            <div class="grid-layout">
                ${recommended.map(createMovieCard).join('')}
            </div>
        </section>
    `;

    applyLazyLoading();

    // Attach local button toggler detail page specific
    const btnMylistDetails = container.querySelector('.btn-mylist-details');
    if (btnMylistDetails) {
        btnMylistDetails.addEventListener('click', () => {
            toggleMyList(movie.id);
            const active = state.myList.includes(movie.id);
            const icon = btnMylistDetails.querySelector('i');
            const label = btnMylistDetails.querySelector('span');
            
            if (active) {
                icon.className = 'fa-solid fa-heart';
                icon.style.color = 'var(--accent-color)';
                label.textContent = 'Remove from List';
            } else {
                icon.className = 'fa-regular fa-heart';
                icon.style.color = '';
                label.textContent = 'Add to My List';
            }
        });
    }
}

// ==========================================================================
// View: About Page Renderer
// ==========================================================================

function renderAbout(container) {
    container.innerHTML = `
        <div class="container">
            <div class="about-hero">
                <div style="z-index:3; max-width:600px; padding:0 2rem;">
                    <h1 class="view-title-main" style="color: white; font-size:3rem;">FlixWave</h1>
                    <p style="color: #cbd5e1; font-size:1.1rem;">Redefining the digital streaming space with premium engineering, speed, and state-of-the-art designs.</p>
                </div>
            </div>
            
            <div class="about-content">
                <div class="about-grid">
                    <div class="about-text">
                        <h2>Our Vision</h2>
                        <p>FlixWave was founded on a simple principle: high-fidelity entertainment should be accessible, visually beautiful, and lightning fast. We curate award-winning movies, binge-worthy television series, and immersive documentaries, giving you the best home theater experience possible.</p>
                        <p>Designed for cinema lovers, FlixWave utilizes advanced algorithms to deliver personalized recommendations that adapt to your mood and watch habits.</p>
                    </div>
                    <img src="https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=600&auto=format&fit=crop" alt="Cinema screen" style="border-radius:var(--border-radius-lg); box-shadow:0 8px 25px var(--shadow-color);">
                </div>
                
                <div class="about-features">
                    <div class="feature-box">
                        <i class="fa-solid fa-bolt feature-icon"></i>
                        <h3>Ultra-Fast Streaming</h3>
                        <p>Experience zero buffering with our globally distributed CDN infrastructure delivering content at lightning speeds.</p>
                    </div>
                    <div class="feature-box">
                        <i class="fa-solid fa-tv feature-icon"></i>
                        <h3>4K HDR & Dolby Atmos</h3>
                        <p>Stream in crystal-clear Ultra HD resolutions accompanied by rich, multidimensional surround sound audio.</p>
                    </div>
                    <div class="feature-box">
                        <i class="fa-solid fa-download feature-icon"></i>
                        <h3>Offline Downloads</h3>
                        <p>Save any title directly to your mobile devices or tablets to watch anywhere without internet connection.</p>
                    </div>
                </div>
                
                <div class="devices-section">
                    <h2>Available Across Your Devices</h2>
                    <p style="color:var(--text-secondary); max-width:600px; margin: 0 auto 2.5rem auto;">Enjoy Netflix-tier compatibility. FlixWave supports simultaneous streaming on up to 4 devices in the Premium tier.</p>
                    
                    <div class="device-icons-grid">
                        <div class="device-item">
                            <i class="fa-solid fa-tv"></i>
                            <span>Smart TV</span>
                        </div>
                        <div class="device-item">
                            <i class="fa-solid fa-laptop"></i>
                            <span>Laptops & PC</span>
                        </div>
                        <div class="device-item">
                            <i class="fa-solid fa-mobile-screen-button"></i>
                            <span>Mobile & Tablet</span>
                        </div>
                        <div class="device-item">
                            <i class="fa-solid fa-gamepad"></i>
                            <span>Consoles</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    applyLazyLoading();
}

// ==========================================================================
// View: Contact Page Renderer (With feedback validations)
// ==========================================================================

function renderContact(container) {
    container.innerHTML = `
        <div class="container contact-grid">
            <div class="contact-info-panel">
                <div>
                    <h1 class="view-title-main">Get in Touch</h1>
                    <p class="view-subtitle">Have questions about subscription, content availability, or billing? Reach out to our customer experience team.</p>
                </div>
                
                <div class="contact-card">
                    <h3 class="contact-title">FlixWave HQ</h3>
                    <ul class="contact-list">
                        <li class="contact-list-item">
                            <i class="fa-solid fa-location-dot"></i>
                            <div>
                                <h4>Headquarters</h4>
                                <p>100 Entertainment Way, Ste 300<br>Los Angeles, CA 90028</p>
                            </div>
                        </li>
                        <li class="contact-list-item">
                            <i class="fa-solid fa-envelope"></i>
                            <div>
                                <h4>Support Email</h4>
                                <p>support@flixwave.com</p>
                            </div>
                        </li>
                        <li class="contact-list-item">
                            <i class="fa-solid fa-phone"></i>
                            <div>
                                <h4>Phone Support</h4>
                                <p>+1 (800) 555-WAVE (Mon-Fri 9am-6pm PST)</p>
                            </div>
                        </li>
                    </ul>
                </div>
            </div>
            
            <div class="contact-form-panel">
                <h3 class="contact-title" style="margin-bottom: 1.5rem;">Send Us a Message</h3>
                
                <div class="form-feedback" id="contact-success-alert">
                    <i class="fa-solid fa-circle-check"></i>
                    <span>Thank you! Your message has been sent successfully. We will get back to you within 24 hours.</span>
                </div>
                
                <form id="contact-form">
                    <div class="form-group-row">
                        <div class="form-group">
                            <label for="contact-name" class="form-label">Full Name</label>
                            <input type="text" id="contact-name" class="form-control" placeholder="John Doe" required>
                        </div>
                        <div class="form-group">
                            <label for="contact-email" class="form-label">Email Address</label>
                            <input type="email" id="contact-email" class="form-control" placeholder="john@example.com" required>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label for="contact-subject" class="form-label">Subject</label>
                        <select id="contact-subject" class="form-control" style="background-color: var(--input-bg);" required>
                            <option value="" disabled selected>Select subject</option>
                            <option value="technical">Technical Support</option>
                            <option value="billing">Billing & Membership</option>
                            <option value="content">Content Suggestion</option>
                            <option value="business">Business Inquiries</option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label for="contact-message" class="form-label">Message</label>
                        <textarea id="contact-message" class="form-control" placeholder="Type your message details here..." required></textarea>
                    </div>
                    
                    <button type="submit" class="btn btn-primary" style="width: 100%;"><i class="fa-solid fa-paper-plane"></i> Submit Message</button>
                </form>
            </div>
        </div>
    `;

    const contactForm = document.getElementById('contact-form');
    const successAlert = document.getElementById('contact-success-alert');

    if (contactForm && successAlert) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            // Perform simulated validation/sending delay
            const submitBtn = contactForm.querySelector('button[type="submit"]');
            const originalHTML = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Sending...`;
            
            setTimeout(() => {
                // Success trigger
                contactForm.reset();
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalHTML;
                
                successAlert.style.display = 'flex';
                successAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
                
                // Hide alert after 5 seconds
                setTimeout(() => {
                    successAlert.style.display = 'none';
                }, 5000);
            }, 1200);
        });
    }
}

// ==========================================================================
// Video Trailer Modal Actions
// ==========================================================================

function openTrailerModal(videoId) {
    const modal = document.getElementById('trailer-modal');
    const iframe = document.getElementById('trailer-video');
    
    if (modal && iframe) {
        // Construct YouTube autoplay URL using privacy mode
        iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`;
        modal.classList.add('open');
        document.body.style.overflow = 'hidden'; // Stop background scrolling
    }
}

function closeTrailerModal() {
    const modal = document.getElementById('trailer-modal');
    const iframe = document.getElementById('trailer-video');
    
    if (modal && iframe) {
        modal.classList.remove('open');
        iframe.src = ''; // Deallocate source to stop playback immediately
        document.body.style.overflow = '';
    }
}

// ==========================================================================
// Document Initialization & Event Listeners
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initial Theme Set
    const body = document.body;
    const themeBtn = document.getElementById('theme-toggle');
    const moonIcon = themeBtn ? themeBtn.querySelector('.moon-icon') : null;
    const sunIcon = themeBtn ? themeBtn.querySelector('.sun-icon') : null;
    
    const applyTheme = (theme) => {
        if (theme === 'light') {
            body.classList.remove('dark-theme');
            body.classList.add('light-theme');
            if (moonIcon) moonIcon.style.display = 'none';
            if (sunIcon) sunIcon.style.display = 'block';
        } else {
            body.classList.remove('light-theme');
            body.classList.add('dark-theme');
            if (moonIcon) moonIcon.style.display = 'block';
            if (sunIcon) sunIcon.style.display = 'none';
        }
    };
    
    applyTheme(state.currentTheme);
    
    if (themeBtn) {
        themeBtn.addEventListener('click', () => {
            state.currentTheme = state.currentTheme === 'dark' ? 'light' : 'dark';
            localStorage.setItem('flixwave_theme', state.currentTheme);
            applyTheme(state.currentTheme);
        });
    }

    // 2. Expandable Search Box Controls
    const searchToggle = document.getElementById('search-toggle');
    const searchBox = document.getElementById('search-box');
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');
    
    if (searchToggle && searchBox && searchInput) {
        searchToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            searchBox.classList.toggle('active');
            if (searchBox.classList.contains('active')) {
                searchInput.focus();
            }
        });
        
        searchInput.addEventListener('input', () => {
            if (searchInput.value) {
                searchClear.style.display = 'block';
            } else {
                searchClear.style.display = 'none';
            }
        });
        
        searchClear.addEventListener('click', (e) => {
            e.stopPropagation();
            searchInput.value = '';
            searchClear.style.display = 'none';
            searchInput.focus();
            // If currently on search results view, clear it
            if (window.location.hash.startsWith('#/search')) {
                window.location.hash = '#/';
            }
        });

        // Trigger search routing on Enter keypress
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && searchInput.value.trim()) {
                window.location.hash = `#/search?q=${encodeURIComponent(searchInput.value.trim())}`;
            }
        });

        // Close search box clicking outside
        document.addEventListener('click', (e) => {
            if (!searchBox.contains(e.target) && !searchInput.value) {
                searchBox.classList.remove('active');
            }
        });
    }

    // 3. Header Sticky background trigger
    const header = document.getElementById('main-header');
    if (header) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 20) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        });
    }

    // 4. Mobile Navigation Drawer toggle
    const menuToggle = document.getElementById('mobile-menu-toggle');
    const mobileDrawer = document.getElementById('mobile-drawer');
    const menuOpen = menuToggle ? menuToggle.querySelector('.menu-open-icon') : null;
    const menuClose = menuToggle ? menuToggle.querySelector('.menu-close-icon') : null;

    if (menuToggle && mobileDrawer) {
        menuToggle.addEventListener('click', () => {
            const isOpen = mobileDrawer.classList.toggle('open');
            if (menuOpen && menuClose) {
                menuOpen.style.display = isOpen ? 'none' : 'block';
                menuClose.style.display = isOpen ? 'block' : 'none';
            }
        });
    }

    // 5. Profile Menu dropdown toggler
    const profileBtn = document.getElementById('profile-btn');
    const profileDropdown = document.getElementById('profile-dropdown');
    if (profileBtn && profileDropdown) {
        profileBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            profileDropdown.classList.toggle('show');
            profileBtn.classList.toggle('active');
        });
        
        document.addEventListener('click', () => {
            profileDropdown.classList.remove('show');
            profileBtn.classList.remove('active');
        });
    }

    // 6. Global Event Delegation for Cards and buttons (Play, MyList, RemoveContinue)
    document.addEventListener('click', (e) => {
        // A. Watch Trailer action
        const btnPlay = e.target.closest('.btn-play-trailer');
        if (btnPlay) {
            e.preventDefault();
            const id = btnPlay.getAttribute('data-id');
            const trailer = btnPlay.getAttribute('data-trailer');
            if (trailer) {
                openTrailerModal(trailer);
                addToContinueWatching(id);
            }
            return;
        }

        // B. Add/Remove Watchlist My List
        const btnMylist = e.target.closest('.btn-mylist');
        if (btnMylist) {
            e.preventDefault();
            const id = btnMylist.getAttribute('data-id');
            toggleMyList(id);
            
            // Sync current button icon state
            const icon = btnMylist.querySelector('i');
            const active = state.myList.includes(id);
            if (active) {
                icon.className = 'fa-solid fa-heart';
                icon.style.color = 'var(--accent-color)';
                btnMylist.setAttribute('title', 'Remove from My List');
            } else {
                icon.className = 'fa-regular fa-heart';
                icon.style.color = '';
                btnMylist.setAttribute('title', 'Add to My List');
            }
            return;
        }

        // C. Remove Continue Watching item
        const btnRemoveContinue = e.target.closest('.btn-remove-continue');
        if (btnRemoveContinue) {
            e.preventDefault();
            const id = btnRemoveContinue.getAttribute('data-id');
            removeFromContinueWatching(id);
            // Re-render current page to apply updates dynamically (Home uses this)
            if (window.location.hash === '#/' || window.location.hash === '') {
                renderHome(document.getElementById('app-content'));
            }
            return;
        }
    });

    // 7. Modal Closing triggers
    const modalClose = document.getElementById('modal-close');
    const modalOverlay = document.getElementById('trailer-modal');
    if (modalClose) modalClose.addEventListener('click', closeTrailerModal);
    if (modalOverlay) {
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) closeTrailerModal();
        });
    }
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeTrailerModal();
    });

    // 8. Listening to continue watching updates dynamically
    document.addEventListener('continue-updated', () => {
        // If continue watching elements are on screen, this helps keep other components in sync
    });

    // 9. Initial Routing execution
    window.addEventListener('hashchange', router);
    router();
});
