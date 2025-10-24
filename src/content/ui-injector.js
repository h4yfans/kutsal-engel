/**
 * UI Injector - Inject UI elements into eksisozluk.com pages
 *
 * Handles creation and management of the "block all" button and progress indicators.
 */

/**
 * Inject "Block All Favorites" button into feedback container
 * @param {HTMLElement} feedbackContainer - Feedback container element
 * @param {number} favoriteCount - Number of favorites
 */
function injectBlockAllButton(feedbackContainer, favoriteCount) {
    // Don't inject if no favorites
    if (favoriteCount === 0) {
        return;
    }

    // Don't inject if button already exists
    if (feedbackContainer.querySelector('.block-all-favorites-btn')) {
        return;
    }

    // Find the dropdown menu with "engelle" link
    const dropdownMenu = feedbackContainer.querySelector('.other.dropdown .dropdown-menu.toggles-menu');
    if (!dropdownMenu) {
        console.warn('[Kutsal Engel] Dropdown menu not found');
        return;
    }


    // Find the "engelle" link's list item
    const engelleLinks = Array.from(dropdownMenu.querySelectorAll('li a'));
    const engelleLi = engelleLinks.find(link => link.textContent.trim() === 'engelle')?.closest('li');

    if (!engelleLi) {
        console.warn('[Kutsal Engel] "engelle" link not found');
        return;
    }

    // Create list item for our button
    const listItem = document.createElement('li');

    // Create button (as a link to match Ekşi style)
    const button = document.createElement('a');
    button.className = 'block-all-favorites-btn';
    button.title = 'bu entry\'i favorileyen tüm kullanıcıları ve yazarı engelle';
    button.href = '#';
    button.textContent = `hepsini yok et (${favoriteCount + 1})`;
    button.style.cssText = 'color: #53ae45 !important;';

    listItem.appendChild(button);

    // Insert after the "engelle" item
    if (engelleLi.nextSibling) {
        dropdownMenu.insertBefore(listItem, engelleLi.nextSibling);
    } else {
        dropdownMenu.appendChild(listItem);
    }
}

/**
 * Get funny progress message based on elapsed time
 * @param {number} current - Current progress
 * @param {number} total - Total items
 * @param {number} elapsedSeconds - Elapsed seconds since start
 * @returns {string} Funny progress message
 */
function getFunnyProgressMessage(current, total, elapsedSeconds) {
    // Funny messages for first 10 seconds (Ekşi Sözlük troll style)
    const funnyMessages = [
        "🧱 engelleniyor... dijital duvar örülüyor, tuğla tuğla 🧱",
        "🚷 biraz sabret... toksik enerji uzaklaştırılıyor 🧘‍♂️",
        "🕵️‍♂️ kullanıcı görünmezliğe bürünüyor... Voldemort modu aktif 😶‍🌫️",
        "🧹 drama temizleniyor... toz alma işlemi %73 🪣",
        "🧊 soğutuluyor... aranızdaki ilişki artık buz gibi 🧊",
        "🧨 engelleme başlatıldı... patlamadan uzaklaş lütfen 💥",
        "🪄 kullanıcıyı sihirli şekilde yok ediyoruz... poof! ✨",
        "🕳️ karşı taraf karadelik moduna alınıyor... ileti yok, umut yok 🕳️",
        "🧠 beyinden siliniyor... sanki hiç tanımamışsın gibi 😌",
        "🦥 engelleniyor... yavaş yavaş unutacaksın zaten 💤",
        "🚫 ban hammer hazırlanıyor... Thor gurur duyardı! ⚡",
        "🧺 toksik düşünceleri sepete atıyoruz... çöpe gitmek üzere 🗑️",
        "🤫 sessiz mod aktif... karşı taraf duvarla konuşacak 🤐",
        "🥶 kullanıcı buz dolabına kaldırıldı... çözülme 2045'te 🧊",
        "🙅‍♂️ istenmeyen çağrılar reddediliyor... telesekreter devrede ☎️",
        "🚪 kapı gösterildi... 'çıkarken ışığı kapat' dedik 🔔",
        "👻 ad soyad ruhlar alemine gönderildi... iletişim çağırana bağlı 🕯️",
        "🎭 rol bitti... perdeler kapanıyor, seyirci yok 🎬",
        "🥷 ninja gibi engellendi... kimse görmedi, hissetmedi 🤫",
        "🐢 engelleniyor... işlemler salyangoz hızıyla ilerliyor ama emin adımlarla 🐌"
    ];

    // Cycle through messages every 1-2 seconds
    const messageIndex = Math.floor(elapsedSeconds / 1.5) % funnyMessages.length;
    return funnyMessages[messageIndex];
}

/**
 * Show progress indicator with funny messages for first 10 seconds
 * @param {HTMLElement} container - Container element
 * @param {number} current - Current progress
 * @param {number} total - Total items
 */
function showProgress(container, current, total) {
    hideProgress(container);

    const progress = document.createElement('div');
    progress.className = 'blocking-progress';
    progress.style.cssText = `
    display: inline-block;
    padding: 4px 8px;
    background: #f0f0f0;
    border-radius: 4px;
    font-size: 12px;
    color: #333;
    margin-left: 8px;
  `;

    // Store start time for funny messages
    progress.dataset.startTime = Date.now();

    // Show initial funny message
    const funnyMessage = getFunnyProgressMessage(current, total, 0);
    progress.textContent = ` (${current}/${total}) - ${funnyMessage}`;

    container.appendChild(progress);
}

/**
 * Update progress indicator with funny messages for first 10 seconds
 * @param {HTMLElement} container - Container element
 * @param {number} current - Current progress
 * @param {number} total - Total items
 */
function updateProgress(container, current, total) {
    const progress = container.querySelector('.blocking-progress');
    if (progress) {
        const startTime = parseInt(progress.dataset.startTime) || Date.now();
        const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);

        const message = getFunnyProgressMessage(current, total, elapsedSeconds);
        progress.textContent = `(${current}/${total}) ${message} `;
    }
}

/**
 * Update progress message
 * @param {HTMLElement} container - Container element
 * @param {string} message - Progress message
 */
function updateProgressMessage(container, message) {
    const progress = container.querySelector('.blocking-progress');
    if (progress) {
        progress.textContent = message;
    }
}

/**
 * Hide progress indicator
 * @param {HTMLElement} container - Container element
 */
function hideProgress(container) {
    const progress = container.querySelector('.blocking-progress');
    if (progress) {
        progress.remove();
    }
}

/**
 * Show button
 * @param {HTMLElement} button - Button element
 */
function showButton(button) {
    if (button) {
        button.style.display = 'block';
    }
}

/**
 * Hide button
 * @param {HTMLElement} button - Button element
 */
function hideButton(button) {
    if (button) {
        button.style.display = 'none';
    }
}



// Export functions
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        injectBlockAllButton,
        getFunnyProgressMessage,
        showProgress,
        updateProgress,
        updateProgressMessage,
        hideProgress,
        showButton,
        hideButton
    };
}

