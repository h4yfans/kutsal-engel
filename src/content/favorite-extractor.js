/**
 * Favorite Extractor - Extract user information from eksisozluk.com favorite lists
 *
 * Handles extraction of usernames from the favorite list popup and entry information.
 */

/**
 * Extract usernames from favorite list popup within a container
 * @param {HTMLElement} container - Container element (feedback-container or entry element)
 * @returns {Array<string>} Array of usernames
 */
function extractUsernames(container) {
    const targetContainer = container || document;
    const favoriteLinks = targetContainer.querySelectorAll('.favorite-list-popup ul li a[href^="/biri/"]');
    const usernames = [];


    favoriteLinks.forEach(link => {
        // Skip caylak links - they are in <li class="separated"> or have id "show-caylak-favs-link"
        const parentLi = link.closest('li');
        if (parentLi && parentLi.classList.contains('separated')) {
            return;
        }

        if (link.id === 'show-caylak-favs-link') {
            return;
        }

        const match = link.href.match(/\/biri\/([^?]+)/);
        if (match) {
            const username = match[1];
            usernames.push(username);
        }
    });

    return usernames;
}

/**
 * Extract çaylak (beginner) users link from a container
 * @param {HTMLElement} container - Container element
 * @returns {string|null} URL to çaylak favorites page or null
 */
function extractCaylakLink(container) {
    const targetContainer = container || document;
    const caylakLink = targetContainer.querySelector('.favorite-list-popup a[href*="caylakfavorites"]');
    if (caylakLink) {
        return caylakLink.getAttribute('href');
    }
    return null;
}

/**
 * Get favorite count from a container
 * @param {HTMLElement} container - Container element
 * @returns {number} Number of favorites
 */
function getFavoriteCount(container) {
    const targetContainer = container || document;
    const favoriteCountElement = targetContainer.querySelector('.favorite-count');
    if (favoriteCountElement) {
        const count = parseInt(favoriteCountElement.textContent, 10);
        return isNaN(count) ? 0 : count;
    }
    return 0;
}

/**
 * Get entry ID from entry element
 * @param {HTMLElement} entryElement - Entry list item element
 * @returns {string|null} Entry ID or null
 */
function getEntryId(entryElement) {
    if (!entryElement) {
        return null;
    }

    const entryId = entryElement.getAttribute('data-id');
    return entryId || null;
}

/**
 * Find the entry element containing the feedback container
 * @param {HTMLElement} feedbackContainer - Feedback container element
 * @returns {HTMLElement|null} Entry element or null
 */
function findEntryElement(feedbackContainer) {
    // Walk up the DOM to find the entry (li with data-id)
    let element = feedbackContainer;
    while (element && element !== document.body) {
        if (element.tagName === 'LI' && element.hasAttribute('data-id')) {
            return element;
        }
        element = element.parentElement;
    }
    return null;
}

// Export functions
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        extractUsernames,
        extractCaylakLink,
        getFavoriteCount,
        getEntryId,
        findEntryElement
    };
}

