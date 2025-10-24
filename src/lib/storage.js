/**
 * Storage Module - Chrome storage.local wrapper for blocked users management
 *
 * Provides functions for managing blocked users, settings, and statistics.
 * All data is stored locally in Chrome's storage.local API (privacy-first).
 */

// Default settings
const DEFAULT_SETTINGS = {
    enabled: true,
    showBlockedCount: true,
    autoBlock: false,
    delayBetweenRequests: 200
};

// Default stats
const DEFAULT_STATS = {
    totalBlocked: 0,
    lastBlockDate: null,
    totalUnblocked: 0,
    bulkActionsCount: 0
};

/**
 * Check if a user is blocked
 * @param {string} username - Username to check
 * @returns {Promise<boolean>} True if user is blocked
 */
async function isUserBlocked(username) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            resolve(username in blockedUsers);
        });
    });
}

/**
 * Get all blocked users
 * @returns {Promise<Object>} Object with username keys and blocked user data
 */
async function getBlockedUsers() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers'], (result) => {
            resolve(result.blockedUsers || {});
        });
    });
}

/**
 * Block multiple users (bulk operation)
 * @param {Array} users - Array of {username, userId, source} objects
 * @returns {Promise<number>} Number of newly blocked users
 */
async function blockUsers(users) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers', 'stats'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            const stats = result.stats || { ...DEFAULT_STATS };

            let newBlocks = 0;
            const now = Date.now();

            users.forEach(({ username, userId, source }) => {
                if (!(username in blockedUsers)) {
                    blockedUsers[username] = {
                        userId,
                        blockedAt: now,
                        source,
                        manual: false
                    };
                    newBlocks++;
                }
            });

            // Update stats
            stats.totalBlocked = (stats.totalBlocked || 0) + newBlocks;
            stats.lastBlockDate = now;
            stats.bulkActionsCount = (stats.bulkActionsCount || 0) + 1;

            chrome.storage.local.set({ blockedUsers, stats }, () => {
                resolve(newBlocks);
            });
        });
    });
}

/**
 * Unblock a user
 * @param {string} username - Username to unblock
 * @returns {Promise<boolean>} True if user was unblocked, false if not found
 */
async function unblockUser(username) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers', 'stats'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            const stats = result.stats || { ...DEFAULT_STATS };

            if (username in blockedUsers) {
                delete blockedUsers[username];
                stats.totalUnblocked = (stats.totalUnblocked || 0) + 1;

                chrome.storage.local.set({ blockedUsers, stats }, () => {
                    resolve(true);
                });
            } else {
                resolve(false);
            }
        });
    });
}

/**
 * Validate blocked user data
 * @param {string} username - Username to validate
 * @param {Object} data - User data to validate
 * @returns {Array<string>} Array of error messages (empty if valid)
 */
function validateBlockedUser(username, data) {
    const errors = [];

    // Username validation (lowercase alphanumeric + hyphens)
    if (!/^[a-z0-9-]+$/.test(username)) {
        errors.push(`Invalid username format: ${username}`);
    }

    // userId validation (numeric string)
    if (!data.userId || !/^\d+$/.test(data.userId)) {
        errors.push(`Invalid userId: ${data.userId}`);
    }

    // blockedAt validation
    if (typeof data.blockedAt !== 'number' || data.blockedAt <= 0) {
        errors.push(`Invalid blockedAt timestamp: ${data.blockedAt}`);
    }

    // source validation
    if (!data.source || (!data.source.startsWith('entry-') && data.source !== 'manual')) {
        errors.push(`Invalid source: ${data.source}`);
    }

    // manual validation
    if (typeof data.manual !== 'boolean') {
        errors.push(`Invalid manual flag: ${data.manual}`);
    }

    return errors;
}

/**
 * Validate settings data
 * @param {Object} settings - Settings to validate
 * @returns {Array<string>} Array of error messages (empty if valid)
 */
function validateSettings(settings) {
    const errors = [];

    if (typeof settings.enabled !== 'boolean') {
        errors.push('enabled must be boolean');
    }

    if (typeof settings.showBlockedCount !== 'boolean') {
        errors.push('showBlockedCount must be boolean');
    }

    if (typeof settings.autoBlock !== 'boolean') {
        errors.push('autoBlock must be boolean');
    }

    if (typeof settings.delayBetweenRequests !== 'number' ||
        settings.delayBetweenRequests < 100 ||
        settings.delayBetweenRequests > 2000) {
        errors.push('delayBetweenRequests must be a number between 100 and 2000');
    }

    return errors;
}

/**
 * Get extension settings
 * @returns {Promise<Object>} Settings object with defaults
 */
async function getSettings() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['settings'], (result) => {
            resolve({ ...DEFAULT_SETTINGS, ...result.settings });
        });
    });
}

/**
 * Update extension settings
 * @param {Object} newSettings - Partial settings object to update
 * @returns {Promise<void>}
 */
async function updateSettings(newSettings) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['settings'], (result) => {
            const settings = { ...result.settings, ...newSettings };
            chrome.storage.local.set({ settings }, resolve);
        });
    });
}

/**
 * Get usage statistics
 * @returns {Promise<Object>} Stats object with defaults
 */
async function getStats() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['stats'], (result) => {
            resolve(result.stats || { ...DEFAULT_STATS });
        });
    });
}

/**
 * Get count of blocked users for a specific entry
 * @param {string} entryId - Entry ID to count blocked users for
 * @returns {Promise<number>} Number of users blocked from this entry
 */
async function getBlockedCountForEntry(entryId) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            const sourcePattern = `entry-${entryId}`;

            const count = Object.values(blockedUsers).filter(
                user => user.source === sourcePattern
            ).length;

            resolve(count);
        });
    });
}

/**
 * Initialize storage with default values
 * @returns {Promise<void>}
 */
async function initializeStorage() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['settings', 'stats', 'blockedUsers'], (result) => {
            const updates = {};

            if (!result.settings) {
                updates.settings = DEFAULT_SETTINGS;
            }

            if (!result.stats) {
                updates.stats = DEFAULT_STATS;
            }

            if (!result.blockedUsers) {
                updates.blockedUsers = {};
            }

            if (Object.keys(updates).length > 0) {
                chrome.storage.local.set(updates, resolve);
            } else {
                resolve();
            }
        });
    });
}

// Export functions
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        isUserBlocked,
        getBlockedUsers,
        blockUsers,
        unblockUser,
        validateBlockedUser,
        validateSettings,
        getSettings,
        updateSettings,
        getStats,
        getBlockedCountForEntry,
        initializeStorage
    };
}

