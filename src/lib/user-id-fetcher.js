/**
 * User ID Fetcher - Extract user IDs from eksisozluk.com profile pages
 *
 * Handles fetching user profile pages and extracting user IDs needed for blocking.
 */

/**
 * Get user ID from profile page
 * @param {string} username - Username to look up
 * @returns {Promise<string>} User ID
 * @throws {Error} If user not found or ID cannot be extracted
 */
async function getUserId(username) {
    try {
        const response = await fetch(
            `https://eksisozluk.com/biri/${username}`,
            {
                credentials: 'include',
            }
        );

        if (!response.ok) {
            if (response.status === 404) {
                throw new Error('User not found');
            }
            throw new Error(`HTTP ${response.status}`);
        }

        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        // Try pattern 1: onclick attribute with blockUser(id)
        const blockLink = doc.querySelector('.other a[onclick*="blockUser"]');
        if (blockLink) {
            const onclickAttr = blockLink.getAttribute('onclick');
            const match = onclickAttr.match(/blockUser\((\d+)\)/);
            if (match) {
                return match[1];
            }
        }

        // Try pattern 2: href attribute with /userrelation/addrelation/
        const blockLinkAlt = doc.querySelector('.other a[href*="/userrelation/addrelation/"]');
        if (blockLinkAlt) {
            const match = blockLinkAlt.href.match(/addrelation\/(\d+)/);
            if (match) {
                return match[1];
            }
        }

        throw new Error('User ID not found in profile page');
    } catch (error) {
        throw error;
    }
}

/**
 * Get çaylak (beginner) users who favorited an entry
 * @param {string} entryId - Entry ID
 * @returns {Promise<Array<string>>} Array of usernames
 */
async function getCaylakFavorites(entryId) {
    try {
        const response = await fetch(
            `https://eksisozluk.com/entry/caylakfavorites?entryid=%23${entryId}`,
            {
                credentials: 'include',
            }
        );

        if (!response.ok) {
            return []; // Return empty array on error (optional feature)
        }

        const html = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        const userLinks = doc.querySelectorAll('a[href^="/biri/"]');
        const usernames = [];

        userLinks.forEach(link => {
            const match = link.href.match(/\/biri\/([^?]+)/);
            if (match) {
                usernames.push(match[1]);
            }
        });

        return usernames;
    } catch (error) {
        // Return empty array on error (çaylak users are optional)
        return [];
    }
}

// Export functions
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        getUserId,
        getCaylakFavorites
    };
}

