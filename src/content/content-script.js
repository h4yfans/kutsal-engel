/**
 * Content Script - Main entry point for the extension on eksisozluk.com pages
 *
 * Handles DOM manipulation, user interaction, and communication with service worker.
 */

// Import modules (these will be loaded via manifest)
// In actual Chrome extension, we'd use import or inline these

/**
 * Initialize extension on page load
 */
async function initialize() {

    // Check if user is logged in (try multiple selectors)
    const userMenu = document.querySelector('#user-menu') ||

        document.querySelector('.messages') ||
        document.querySelector('.user-menu') ||
        document.querySelector('[data-username]') ||
        document.querySelector('.logout-link');

    if (!userMenu) {
        console.warn('[Kutsal Engel] Could not detect login status - proceeding anyway');

        // Don't return - proceed anyway to be safe
    }

    // Wait for DOM to be ready
    if (document.readyState === 'loading') {

        document.addEventListener('DOMContentLoaded', setupExtension);
    } else {
        setupExtension();
    }
}

/**
 * Setup extension functionality
 */
function setupExtension() {

    // Find all entry feedback containers
    const feedbackContainers = document.querySelectorAll('.feedback-container');

    feedbackContainers.forEach((container, index) => {
        setupEntryButtons(container);
    });

    // Watch for dynamically loaded content (infinite scroll)
    observeNewEntries();
}

/**
 * Setup buttons for a single entry
 * @param {HTMLElement} feedbackContainer - Feedback container element
 */
async function setupEntryButtons(feedbackContainer) {
    // Check if button already injected
    if (feedbackContainer.querySelector('.block-all-favorites-btn')) {

        return;
    }

    // Get favorite count element
    const favoriteCountElement = feedbackContainer.querySelector('.favorite-count');
    if (!favoriteCountElement) {

        return;
    }

    const favoriteCountText = favoriteCountElement.textContent.trim();
    const totalFavoriteCount = parseInt(favoriteCountText, 10);


    if (isNaN(totalFavoriteCount) || totalFavoriteCount === 0) {

        return;
    }

    // Get entry ID to fetch the actual favorite list
    const entryElement = feedbackContainer.closest('li[data-id]');
    if (!entryElement) {

        return;
    }
    const entryId = entryElement.getAttribute('data-id');

    // Fetch favorite list HTML to count non-caylak users (with retry)
    let nonCaylakCount = totalFavoriteCount; // Default to total count
    const maxRetries = 3;
    let retryCount = 0;
    let favoriteListHtml = null;

    while (retryCount < maxRetries && !favoriteListHtml) {
        try {
            favoriteListHtml = await fetchFavoriteList(entryId);

            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = favoriteListHtml;

            // Count non-caylak user links (exclude links in <li class="separated">)
            const allUserLinks = tempDiv.querySelectorAll('ul li a[href^="/biri/"]');
            let count = 0;
            allUserLinks.forEach(link => {
                const parentLi = link.closest('li');
                // Skip if in separated list or is the caylak link
                if (!parentLi || !parentLi.classList.contains('separated')) {
                    if (link.id !== 'show-caylak-favs-link') {
                        count++;
                    }
                }
            });
            nonCaylakCount = count;
        } catch (error) {
            retryCount++;

            if (retryCount < maxRetries) {
                // Exponential backoff: 1s, 2s, 4s
                const delay = Math.pow(2, retryCount - 1) * 1000;
                await new Promise(resolve => setTimeout(resolve, delay));
            } else {
                console.warn('[Kutsal Engel] All retry attempts failed, using total count:', error);
            }
        }
    }

    if (nonCaylakCount === 0) {
        return;
    }


    // Inject button with non-caylak count
    injectBlockAllButton(feedbackContainer, nonCaylakCount);

    // Add click handler
    const button = feedbackContainer.querySelector('.block-all-favorites-btn');
    if (button) {
        button.addEventListener('click', (e) => handleBlockAllClick(e, feedbackContainer));
    } else {
        console.error('[Kutsal Engel] Button injection failed!');
    }
}

/**
 * Handle "Block All" button click
 * @param {Event} event - Click event
 * @param {HTMLElement} feedbackContainer - Feedback container
 */
async function handleBlockAllClick(event, feedbackContainer) {
    event.preventDefault();



    // Find entry element
    let entryElement = feedbackContainer.closest('li[data-id]');
    if (!entryElement) {
        console.error('[Kutsal Engel] Could not find entry element');
        showErrorMessage(feedbackContainer, 'Could not find entry');
        return;
    }

    const entryId = entryElement.getAttribute('data-id');
    if (!entryId) {
        console.error('[Kutsal Engel] Could not find entry ID');
        showErrorMessage(feedbackContainer, 'Could not find entry ID');
        return;
    }

    // Show initial progress message

    showProgress(feedbackContainer, 0, 1);
    updateProgressMessage(feedbackContainer, 'favoriler iniyor... listede bit mit var mı bakılıyor 🪲');

    // Fetch favorite list from API first
    try {

        const favoriteListHtml = await fetchFavoriteList(entryId);


        // Inject the HTML into the favorite-list-popup
        const favoriteListPopup = feedbackContainer.querySelector('.favorite-list-popup');
        if (!favoriteListPopup) {
            console.error('[Kutsal Engel] ❌ .favorite-list-popup not found in container');
            showErrorMessage(feedbackContainer, 'Could not find favorite list container');
            return;
        }

        // Parse and inject the HTML

        favoriteListPopup.innerHTML = favoriteListHtml;

    } catch (error) {
        console.error('[Kutsal Engel] ❌ Error fetching favorite list:', error);
        showErrorMessage(feedbackContainer, 'Failed to fetch favorites: ' + error.message);
        return;
    }

    // Extract usernames from favorites



    const usernames = extractUsernames(feedbackContainer);



    // Extract entry author and add to the list
    const entryAuthorLink = entryElement.querySelector('.entry-author');
    if (entryAuthorLink) {
        const authorMatch = entryAuthorLink.href.match(/\/biri\/([^?]+)/);
        if (authorMatch) {
            const authorUsername = authorMatch[1];
            // Add author at the beginning of the list if not already present
            if (!usernames.includes(authorUsername)) {
                usernames.unshift(authorUsername);

            }
        }
    }

    if (usernames.length === 0) {
        console.warn('[Kutsal Engel] ⚠️ No usernames found!');
        console.warn('[Kutsal Engel] Checking favorite list structure...');

        const favoriteListPopup = feedbackContainer.querySelector('.favorite-list-popup');
        if (!favoriteListPopup) {
            console.error('[Kutsal Engel] ❌ .favorite-list-popup not found in container');
        } else {
            const links = favoriteListPopup.querySelectorAll('a[href^="/biri/"]');
        }

        showErrorMessage(feedbackContainer, 'No users to block');
        return;
    }



    // Get entry title and URL
    const entryTitle = getEntryTitle();
    const entryUrl = getEntryUrl();


    // Show progress

    showProgress(feedbackContainer, 0, usernames.length);

    // Send message to service worker


    try {
        const response = await sendMessageToServiceWorker({
            action: 'bulkBlock',
            usernames: usernames,
            entryId: entryId,
            entryTitle: entryTitle,
            entryUrl: entryUrl
        });



        if (response.success) {
            showSuccessMessage(feedbackContainer, response.blocked, response.failed);

            if (response.failed > 0) {
                console.warn(`[Kutsal Engel] ⚠️ ${response.failed} users failed to block`);
                if (response.errors) {
                    console.warn('[Kutsal Engel] Errors:', response.errors);
                }
            }

            // Start the funny fade-out animation after a delay
            if (response.blocked > 0) {
                setTimeout(() => {
                    startFunnyFadeOut(feedbackContainer);
                }, 2000); // Wait 2 seconds after success message
            }
        } else {
            showErrorMessage(feedbackContainer, response.error || 'Blocking failed');
            console.error('[Kutsal Engel] ❌ Blocking failed:', response.error);
        }
    } catch (error) {
        showErrorMessage(feedbackContainer, 'Error: ' + error.message);
        console.error('[Kutsal Engel] ❌ Error during bulk block:', error);
        console.error('[Kutsal Engel] Error stack:', error.stack);
    }
}


/**
 * Extract usernames from entry's favorite list
 * @param {HTMLElement} feedbackContainer - Feedback container
 * @returns {Array<string>} Array of usernames
 */
function extractUsernamesFromEntry(feedbackContainer) {
    const usernames = [];
    const favoriteLinks = feedbackContainer.querySelectorAll('.favorite-list-popup ul li a[href^="/biri/"]');

    favoriteLinks.forEach(link => {
        const match = link.href.match(/\/biri\/([^?]+)/);
        if (match) {
            usernames.push(match[1]);
        }
    });

    return usernames;
}

/**
 * Send message to service worker
 * @param {Object} message - Message object
 * @returns {Promise<Object>} Response from service worker
 */
function sendMessageToServiceWorker(message) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(message, (response) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
            } else {
                resolve(response);
            }
        });
    });
}

/**
 * Observe for new entries (infinite scroll)
 */
function observeNewEntries() {
    const entryList = document.querySelector('#entry-item-list');
    if (!entryList) {
        return;
    }

    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            mutation.addedNodes.forEach((node) => {
                if (node.nodeType === Node.ELEMENT_NODE) {
                    const feedbackContainer = node.querySelector('.feedback-container');
                    if (feedbackContainer) {
                        setupEntryButtons(feedbackContainer);
                    }
                }
            });
        });
    });

    observer.observe(entryList, {
        childList: true,
        subtree: true
    });
}

// Inline helper functions (since we can't import modules in content scripts easily)

/**
 * Get entry title from the page
 * @returns {string} Entry title or empty string
 */
function getEntryTitle() {
    // Try to get title from h1#title a[itemprop="url"] span[itemprop="name"]
    const titleElement = document.querySelector('#title a[itemprop="url"] span[itemprop="name"]');
    if (titleElement) {
        return titleElement.textContent.trim();
    }

    // Fallback: try h1#title a
    const titleLink = document.querySelector('#title a');
    if (titleLink) {
        return titleLink.textContent.trim();
    }

    return '';
}

/**
 * Get entry URL from the page
 * @returns {string} Entry URL or empty string
 */
function getEntryUrl() {
    // Try to get URL from h1#title a[itemprop="url"]
    const titleLink = document.querySelector('#title a[itemprop="url"]');
    if (titleLink) {
        return titleLink.getAttribute('href') || '';
    }

    // Fallback: try h1#title a
    const titleLinkFallback = document.querySelector('#title a');
    if (titleLinkFallback) {
        return titleLinkFallback.getAttribute('href') || '';
    }

    return '';
}

/**
 * Fetch favorite list for an entry from API
 * @param {string} entryId - Entry ID
 * @returns {Promise<string>} HTML content of favorite list
 */
async function fetchFavoriteList(entryId) {
    try {
        const timestamp = Date.now();
        const response = await fetch(
            `https://eksisozluk.com/entry/favorileyenler?entryId=${entryId}&_=${timestamp}`,
            {
                method: 'GET',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    'Accept': '*/*',
                },
                credentials: 'include',
            }
        );

        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Not logged in');
            }
            throw new Error(`HTTP ${response.status}`);
        }

        const html = await response.text();
        return html;
    } catch (error) {
        throw error;
    }
}


function showSuccessMessage(container, blocked, failed) {
    hideProgress(container);

    const message = document.createElement('div');
    message.className = 'block-all-success';
    message.style.cssText = `
    display: inline-block;
    padding: 4px 8px;
    background: #81c14b;
    color: white;
    border-radius: 4px;
    font-size: 12px;
    margin-left: 8px;
  `;

    if (failed > 0) {
        message.textContent = `✓ ${blocked} kisi uctu...(${failed} kisi ucamadi, bi f5 at 🧱)`;
        message.style.background = '#f39c12';
    } else {
        message.textContent = `✓ ${blocked} kisi uctu...`;
    }

    container.appendChild(message);
    setTimeout(() => message.remove(), 5000);
}

function showErrorMessage(container, error) {
    hideProgress(container);

    const message = document.createElement('div');
    message.className = 'block-all-error';
    message.style.cssText = `
    display: inline-block;
    padding: 4px 8px;
    background: #e74c3c;
    color: white;
    border-radius: 4px;
    font-size: 12px;
    margin-left: 8px;
  `;
    message.textContent = `✗ ${error}`;

    container.appendChild(message);
    setTimeout(() => message.remove(), 5000);
}

// Listen for progress updates from service worker
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'blockingProgress') {


        // Find all progress indicators and update them
        const progressIndicators = document.querySelectorAll('.blocking-progress');
        progressIndicators.forEach(indicator => {
            updateProgress(indicator.parentElement, message.current, message.total);
        });
    }
});

/**
 * Start professional fade-out animation for the entry
 * @param {HTMLElement} feedbackContainer - Feedback container element
 */
function startFunnyFadeOut(feedbackContainer) {
    const entryElement = feedbackContainer.closest('li[data-id]');
    if (!entryElement) {
        console.warn('[Kutsal Engel] Could not find entry element for fade-out');
        return;
    }



    // Add smooth fade-out animation
    const style = document.createElement('style');
    style.textContent = `
        @keyframes professionalFadeOut {
            0% {
                opacity: 1;
                transform: translateY(0);
            }
            100% {
                opacity: 0;
                transform: translateY(-10px);
            }
        }
    `;
    document.head.appendChild(style);

    // Apply fade-out animation
    entryElement.style.transition = 'opacity 1s ease-out, transform 1s ease-out';
    entryElement.style.animation = 'professionalFadeOut 1s ease-out forwards';

    // Remove the entry after animation completes
    setTimeout(() => {

        entryElement.style.display = 'none';
        // Remove the style element
        if (style.parentNode) {
            style.parentNode.removeChild(style);
        }
    }, 1000);
}

// Initialize when script loads
initialize();

