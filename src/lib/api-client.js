/**
 * API Client - Eksisozluk.com API wrapper
 *
 * Handles all API interactions with eksisozluk.com including blocking users
 * and fetching user information.
 */

/**
 * Helper function to sleep for specified milliseconds
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Block a user on eksisozluk.com
 * @param {string} userId - The user ID to block
 * @returns {Promise<boolean>} True if blocked successfully
 * @throws {Error} If request fails
 */
async function blockUser(userId) {
    try {
        const response = await fetch(
            `https://eksisozluk.com/userrelation/addrelation/${userId}?r=m`,
            {
                method: 'POST',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'include', // Include cookies for authentication
            }
        );

        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Not logged in');
            }
            if (response.status === 429) {
                throw new Error('Rate limited');
            }
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        return data.Success === true;
    } catch (error) {
        throw error;
    }
}

/**
 * Block a user with retry logic (exponential backoff)
 * @param {string} userId - The user ID to block
 * @param {number} maxRetries - Maximum number of retry attempts (default: 3)
 * @returns {Promise<Object>} {success: boolean, userId: string, error?: string}
 */
async function blockUserWithRetry(userId, maxRetries = 3) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const success = await blockUser(userId);
            if (success) {
                return { success: true, userId };
            }
            // If not successful but no error, wait before retry
            if (attempt < maxRetries - 1) {
                await sleep(1000 * Math.pow(2, attempt)); // 1s, 2s, 4s
            }
        } catch (error) {
            if (attempt === maxRetries - 1) {
                // Last attempt failed
                return {
                    success: false,
                    userId,
                    error: error.message
                };
            }
            // Wait before retry (exponential backoff)
            await sleep(1000 * Math.pow(2, attempt));
        }
    }

    // Should not reach here, but just in case
    return {
        success: false,
        userId,
        error: 'Max retries exceeded'
    };
}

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
 * Unblock a user on eksisozluk.com
 * @param {string} userId - The user ID to unblock
 * @returns {Promise<boolean>} True if unblocked successfully
 * @throws {Error} If request fails
 */
async function unblockUser(userId) {
    try {
        const response = await fetch(
            `https://eksisozluk.com/userrelation/removerelation/${userId}?r=m`,
            {
                method: 'POST',
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'include', // Include cookies for authentication
            }
        );

        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Not logged in');
            }
            if (response.status === 429) {
                throw new Error('Rate limited');
            }
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        return data.Success === true;
    } catch (error) {
        throw error;
    }
}

/**
 * Fetch favorite list for an entry
 * @param {string} entryId - Entry ID
 * @returns {Promise<string>} HTML content of favorite list
 * @throws {Error} If request fails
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
        blockUser,
        blockUserWithRetry,
        getUserId,
        unblockUser,
        fetchFavoriteList,
        getCaylakFavorites
    };
}

