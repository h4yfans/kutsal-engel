/**
 * Service Worker - Background script for handling bulk blocking operations
 *
 * Handles API requests, state management, and communication with content scripts.
 */

console.log('[Kutsal Engel] Starting...');

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('[Service Worker] ================================');
    console.log('[Service Worker] 📨 Received message:', {
        action: message.action,
        usernames: message.usernames,
        entryId: message.entryId,
        sender: sender.tab ? `Tab ${sender.tab.id}` : 'Unknown'
    });

    if (message.action === 'bulkBlock') {
        console.log('[Service Worker] 🚀 Starting bulk block operation...');

        const tabId = sender.tab?.id;
        const entryTitle = message.entryTitle || '';
        const entryUrl = message.entryUrl || '';

        handleBulkBlock(message.usernames, message.entryId, tabId, entryTitle, entryUrl)
            .then(result => {
                console.log('[Service Worker] ✅ Bulk block completed, sending response:', result);
                sendResponse(result);
            })
            .catch(error => {
                console.error('[Service Worker] ❌ Bulk block error:', error);
                console.error('[Service Worker] Error stack:', error.stack);
                sendResponse({
                    success: false,
                    error: error.message
                });
            });

        console.log('[Service Worker] ⏳ Keeping message channel open for async response');
        return true; // Keep channel open for async response
    }

    if (message.action === 'getBlockedCountForEntry') {
        console.log('[Service Worker] 📊 Getting blocked count for entry:', message.entryId);

        getBlockedCountForEntry(message.entryId)
            .then(count => {
                console.log('[Service Worker] ✅ Blocked count retrieved:', count);
                sendResponse({
                    success: true,
                    count: count
                });
            })
            .catch(error => {
                console.error('[Service Worker] ❌ Error getting blocked count:', error);
                sendResponse({
                    success: false,
                    count: 0,
                    error: error.message
                });
            });

        return true; // Keep channel open for async response
    }

    if (message.action === 'unblockUser') {
        console.log('[Service Worker] 🔓 Unblocking user:', message.username, message.userId);

        handleUnblockUser(message.username, message.userId)
            .then(result => {
                console.log('[Service Worker] ✅ Unblock completed:', result);
                sendResponse(result);
            })
            .catch(error => {
                console.error('[Service Worker] ❌ Unblock error:', error);
                sendResponse({
                    success: false,
                    error: error.message
                });
            });

        return true; // Keep channel open for async response
    }

    console.log('[Service Worker] ⚠️ Unknown action:', message.action);
    return false;
});

/**
 * Send progress update to content script
 * @param {number} tabId - Tab ID
 * @param {number} current - Current progress
 * @param {number} total - Total items
 */
function sendProgressUpdate(tabId, current, total) {
    if (tabId) {
        chrome.tabs.sendMessage(tabId, {
            action: 'blockingProgress',
            current: current,
            total: total
        }).catch(() => {
            // Ignore errors (tab might be closed)
        });
    }
}

/**
 * Handle bulk blocking operation
 * @param {Array<string>} usernames - Usernames to block
 * @param {string} entryId - Entry ID where block was initiated
 * @param {number} tabId - Tab ID for progress updates
 * @param {string} entryTitle - Entry title
 * @param {string} entryUrl - Entry URL
 * @returns {Promise<Object>} Result object
 */
async function handleBulkBlock(usernames, entryId, tabId, entryTitle = '', entryUrl = '') {
    console.log(`[Service Worker] ====== BULK BLOCK START ======`);
    console.log(`[Service Worker] Input: ${usernames.length} users, Entry ID: ${entryId}, Tab ID: ${tabId}`);
    console.log(`[Service Worker] Entry: ${entryTitle} (${entryUrl})`);
    console.log(`[Service Worker] Usernames:`, usernames);

    // Check if users are already blocked (deduplication)
    console.log('[Service Worker] Step 1: Checking for already blocked users...');
    const usersToBlock = await filterAlreadyBlocked(usernames);
    console.log(`[Service Worker] Step 1 complete: ${usersToBlock.length} users need blocking (${usernames.length - usersToBlock.length} already blocked)`);

    if (usersToBlock.length === 0) {
        console.log('[Service Worker] ℹ️ All users already blocked, nothing to do');
        return {
            success: true,
            blocked: 0,
            failed: 0,
            message: 'All users already blocked'
        };
    }

    // Get settings for rate limiting
    console.log('[Service Worker] Step 2: Loading settings...');
    const settings = await getSettings();
    const delay = settings.delayBetweenRequests || 200;
    console.log('[Service Worker] Step 2 complete: Delay between requests:', delay, 'ms');

    const results = {
        blocked: 0,
        failed: 0,
        errors: [],
        blockedUsersData: [] // Store username -> userId mapping
    };

    // Block each user
    console.log('[Service Worker] Step 3: Blocking users...');
    for (let i = 0; i < usersToBlock.length; i++) {
        const username = usersToBlock[i];
        console.log(`[Service Worker] ------ User ${i + 1}/${usersToBlock.length}: ${username} ------`);

        // Send progress update
        sendProgressUpdate(tabId, i, usersToBlock.length);

        try {
            // Fetch user ID
            console.log(`[Service Worker] Fetching user ID for: ${username}`);
            const userId = await getUserId(username);
            console.log(`[Service Worker] ✅ User ID found: ${userId}`);

            // Block user with retry
            console.log(`[Service Worker] Attempting to block user ${userId} (${username})...`);
            const blockResult = await blockUserWithRetry(userId, 20);
            console.log(`[Service Worker] Block result:`, blockResult);

            if (blockResult.success) {
                results.blocked++;
                results.blockedUsersData.push({ username, userId });
                console.log(`[Service Worker] ✅ Blocked ${username} (${i + 1}/${usersToBlock.length})`);

                // Store the user immediately after successful block
                await saveBlockedUserImmediately(username, userId, entryId, entryTitle, entryUrl);

                // Send progress update after successful block
                sendProgressUpdate(tabId, i + 1, usersToBlock.length);
            } else {
                results.failed++;
                results.errors.push(`${username}: ${blockResult.error}`);
                console.warn(`[Service Worker] ❌ Failed to block ${username}:`, blockResult.error);
            }
        } catch (error) {
            // Check if error is "User not found" - if so, just ignore it
            if (error.message === 'User not found') {
                console.log(`[Service Worker] ℹ️ User not found, skipping: ${username}`);
                // Don't count as failed, just continue
            } else {
                // Other errors count as failures
                results.failed++;
                results.errors.push(`${username}: ${error.message}`);
                console.error(`[Service Worker] ❌ Error blocking ${username}:`, error.message);
                console.error(`[Service Worker] Stack:`, error.stack);
            }
        }

        // Rate limiting delay between requests
        if (i < usersToBlock.length - 1) {
            console.log(`[Service Worker] Waiting ${delay}ms before next request...`);
            await sleep(delay);
        }
    }

    // Update bulk action stats (users already stored individually)
    console.log('[Service Worker] Step 4: Updating bulk action stats...');
    if (results.blocked > 0) {
        await updateBulkActionStats();
        console.log('[Service Worker] ✅ Bulk action stats updated');
    } else {
        console.log('[Service Worker] ℹ️ No users blocked, stats not updated');
    }

    console.log(`[Service Worker] ====== BULK BLOCK COMPLETE ======`);
    console.log(`[Service Worker] Summary: ${results.blocked} blocked, ${results.failed} failed`);
    if (results.errors.length > 0) {
        console.log(`[Service Worker] Errors:`, results.errors);
    }

    return {
        success: true,
        blocked: results.blocked,
        failed: results.failed,
        errors: results.failed > 0 ? results.errors : undefined
    };
}

/**
 * Handle unblock user operation
 * @param {string} username - Username to unblock
 * @param {string} userId - User ID to unblock
 * @returns {Promise<Object>} Result object
 */
async function handleUnblockUser(username, userId) {
    console.log(`[Service Worker] ====== UNBLOCK START ======`);
    console.log(`[Service Worker] Username: ${username}, User ID: ${userId}`);

    // Validate userId
    if (!userId || userId === 'pending') {
        console.error(`[Service Worker] ❌ Invalid userId: ${userId}`);
        return {
            success: false,
            error: `Invalid userId: ${userId}`
        };
    }

    try {
        // Call API to unblock user
        console.log('[Service Worker] Calling unblock API...');
        const success = await unblockUserAPI(userId);

        if (success) {
            console.log('[Service Worker] ✅ API unblock successful');

            // Remove from storage
            await removeFromStorage(username);
            console.log('[Service Worker] ✅ Removed from storage');

            return {
                success: true,
                username: username
            };
        } else {
            console.warn('[Service Worker] ⚠️ API returned false');
            return {
                success: false,
                error: 'API returned false'
            };
        }
    } catch (error) {
        console.error('[Service Worker] ❌ Error during unblock:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * Unblock user via API
 * @param {string} userId - User ID to unblock
 * @returns {Promise<boolean>} True if successful
 */
async function unblockUserAPI(userId) {
    const url = `https://eksisozluk.com/userrelation/removerelation/${userId}?r=m`;
    console.log(`[Service Worker] 🔓 Unblocking user ID: ${userId}`);
    console.log(`[Service Worker] URL: ${url}`);

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
    });

    console.log(`[Service Worker] Unblock response: ${response.status} ${response.statusText}`);

    if (response.status === 200) {
        console.log(`[Service Worker] ✅ Unblock successful (200 OK)`);
        return true;
    }

    if (response.status === 401) {
        console.error(`[Service Worker] ❌ Not logged in (401)`);
        throw new Error('Not logged in');
    }

    if (response.status === 429) {
        console.error(`[Service Worker] ❌ Rate limited (429)`);
        throw new Error('Rate limited');
    }

    console.error(`[Service Worker] ❌ HTTP error: ${response.status}`);
    throw new Error(`HTTP ${response.status}`);
}

/**
 * Remove user from storage
 * @param {string} username - Username to remove
 * @returns {Promise<void>}
 */
async function removeFromStorage(username) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers', 'stats'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            const stats = result.stats || {};

            if (username in blockedUsers) {
                delete blockedUsers[username];

                // Update stats
                stats.totalUnblocked = (stats.totalUnblocked || 0) + 1;
                if (stats.totalBlocked > 0) {
                    stats.totalBlocked--;
                }

                chrome.storage.local.set({ blockedUsers, stats }, resolve);
            } else {
                resolve();
            }
        });
    });
}

/**
 * Get count of blocked users for a specific entry
 * @param {string} entryId - Entry ID
 * @returns {Promise<number>} Count of blocked users from this entry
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
 * Filter out already blocked users
 * @param {Array<string>} usernames - Usernames to check
 * @returns {Promise<Array<string>>} Usernames not yet blocked
 */
async function filterAlreadyBlocked(usernames) {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            const usersToBlock = usernames.filter(username => !(username in blockedUsers));
            resolve(usersToBlock);
        });
    });
}

/**
 * Get settings from storage
 * @returns {Promise<Object>} Settings object
 */
async function getSettings() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['settings'], (result) => {
            const defaultSettings = {
                enabled: true,
                showBlockedCount: true,
                autoBlock: false,
                delayBetweenRequests: 200
            };
            resolve({ ...defaultSettings, ...result.settings });
        });
    });
}

/**
 * Update bulk action stats (increment counter)
 * @returns {Promise<void>}
 */
async function updateBulkActionStats() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['stats'], (result) => {
            const stats = result.stats || {
                totalBlocked: 0,
                lastBlockDate: null,
                totalUnblocked: 0,
                bulkActionsCount: 0
            };

            stats.bulkActionsCount = (stats.bulkActionsCount || 0) + 1;

            chrome.storage.local.set({ stats }, () => {
                console.log(`[Service Worker] ✅ Updated bulk action count: ${stats.bulkActionsCount}`);
                resolve();
            });
        });
    });
}

/**
 * Save a single blocked user to storage immediately
 * @param {string} username - Username to store
 * @param {string} userId - User ID
 * @param {string} entryId - Entry ID
 * @param {string} entryTitle - Entry title
 * @param {string} entryUrl - Entry URL
 * @returns {Promise<void>}
 */
async function saveBlockedUserImmediately(username, userId, entryId, entryTitle = '', entryUrl = '') {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers', 'stats'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            const stats = result.stats || {
                totalBlocked: 0,
                lastBlockDate: null,
                totalUnblocked: 0,
                bulkActionsCount: 0
            };

            const now = Date.now();

            // Add the blocked user if not already present
            if (!(username in blockedUsers)) {
                blockedUsers[username] = {
                    userId: userId, // Store actual userId
                    blockedAt: now,
                    source: `entry-${entryId}`,
                    entryTitle: entryTitle, // Store entry title
                    entryUrl: entryUrl, // Store entry URL
                    manual: false
                };

                // Update stats
                stats.totalBlocked = (stats.totalBlocked || 0) + 1;
                stats.lastBlockDate = now;
                stats.lastEntryId = entryId; // Track last entry ID
            }

            chrome.storage.local.set({ blockedUsers, stats }, () => {
                console.log(`[Service Worker] ✅ Stored ${username} immediately in storage`);
                resolve();
            });
        });
    });
}

/**
 * Save blocked users to storage (batch operation - kept for backward compatibility)
 * @param {Array<Object>} blockedUsersData - Array of {username, userId} objects
 * @param {string} entryId - Entry ID
 * @param {string} entryTitle - Entry title
 * @param {string} entryUrl - Entry URL
 * @returns {Promise<void>}
 */
async function saveBlockedUsers(blockedUsersData, entryId, entryTitle = '', entryUrl = '') {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers', 'stats'], (result) => {
            const blockedUsers = result.blockedUsers || {};
            const stats = result.stats || {
                totalBlocked: 0,
                lastBlockDate: null,
                totalUnblocked: 0,
                bulkActionsCount: 0
            };

            const now = Date.now();

            // Add blocked users with their actual userIds
            blockedUsersData.forEach(({ username, userId }) => {
                if (!(username in blockedUsers)) {
                    blockedUsers[username] = {
                        userId: userId, // Store actual userId
                        blockedAt: now,
                        source: `entry-${entryId}`,
                        entryTitle: entryTitle, // Store entry title
                        entryUrl: entryUrl, // Store entry URL
                        manual: false
                    };
                }
            });

            // Update stats
            stats.totalBlocked = (stats.totalBlocked || 0) + blockedUsersData.length;
            stats.lastBlockDate = now;
            stats.lastEntryId = entryId; // Track last entry ID
            stats.bulkActionsCount = (stats.bulkActionsCount || 0) + 1;

            chrome.storage.local.set({ blockedUsers, stats }, resolve);
        });
    });
}

/**
 * Get user ID from profile page
 * @param {string} username - Username
 * @returns {Promise<string>} User ID
 */
async function getUserId(username) {
    const url = `https://eksisozluk.com/biri/${username}`;
    console.log(`[Service Worker] Fetching profile: ${url}`);

    const response = await fetch(url, { credentials: 'include' });

    console.log(`[Service Worker] Profile response: ${response.status} ${response.statusText}`);

    if (!response.ok) {
        if (response.status === 404) {
            console.error(`[Service Worker] ❌ User not found: ${username}`);
            throw new Error('User not found');
        }
        if (response.status === 401) {
            console.error(`[Service Worker] ❌ Not logged in (401)`);
            throw new Error('Not logged in');
        }
        console.error(`[Service Worker] ❌ HTTP error: ${response.status}`);
        throw new Error(`HTTP ${response.status}`);
    }

    const html = await response.text();
    console.log(`[Service Worker] Profile HTML length: ${html.length} chars`);

    // Use regex to extract user ID - DOMParser is not available in service workers!
    // Look for: data-add-url="/userrelation/addrelation/2465706?r=m"

    console.log(`[Service Worker] Trying pattern 1: data-add-url="/userrelation/addrelation/(\\d+)"`);
    const dataAddUrlMatch = html.match(/data-add-url="\/userrelation\/addrelation\/(\d+)/);
    if (dataAddUrlMatch) {
        const userId = dataAddUrlMatch[1];
        console.log(`[Service Worker] ✅ Extracted user ID from data-add-url: ${userId}`);
        return userId;
    } else {
        console.log(`[Service Worker] Pattern 1 failed: No match found`);
    }

    // Try pattern 2: Look for data-remove-url (in case user is already blocked)
    console.log(`[Service Worker] Trying pattern 2: data-remove-url="/userrelation/removerelation/(\\d+)"`);
    const dataRemoveUrlMatch = html.match(/data-remove-url="\/userrelation\/removerelation\/(\d+)/);
    if (dataRemoveUrlMatch) {
        const userId = dataRemoveUrlMatch[1];
        console.log(`[Service Worker] ✅ Extracted user ID from data-remove-url: ${userId}`);
        console.log(`[Service Worker] ⚠️ Note: User might already be blocked`);
        return userId;
    } else {
        console.log(`[Service Worker] Pattern 2 failed: No match found`);
    }

    // Try pattern 3: Look for onclick="blockUser(id)"
    console.log(`[Service Worker] Trying pattern 3: onclick="blockUser\\((\\d+)\\)"`);
    const onclickMatch = html.match(/onclick="blockUser\((\d+)\)/);
    if (onclickMatch) {
        const userId = onclickMatch[1];
        console.log(`[Service Worker] ✅ Extracted user ID from onclick: ${userId}`);
        return userId;
    } else {
        console.log(`[Service Worker] Pattern 3 failed: No match found`);
    }

    // Debug: Show a snippet of HTML around "relation" or "engelle"
    console.log(`[Service Worker] ⚠️ Could not find user ID, showing relevant HTML snippets...`);

    const relationMatches = html.match(/.{0,200}(relation-link|blocked-link|engelle).{0,200}/gi);
    if (relationMatches) {
        console.log(`[Service Worker] Found ${relationMatches.length} potential matches:`);
        relationMatches.slice(0, 3).forEach((snippet, i) => {
            console.log(`[Service Worker]   ${i + 1}. ...${snippet}...`);
        });
    } else {
        console.log(`[Service Worker] No matches found for "relation-link", "blocked-link", or "engelle"`);
    }

    // Show any data-add-url or data-remove-url attributes
    const dataUrlMatches = html.match(/data-(add|remove)-url="[^"]+"/gi);
    if (dataUrlMatches) {
        console.log(`[Service Worker] Found ${dataUrlMatches.length} data-*-url attributes:`);
        dataUrlMatches.forEach((match, i) => {
            console.log(`[Service Worker]   ${i + 1}. ${match}`);
        });
    }

    throw new Error('User ID not found in profile');
}

/**
 * Block a user
 * @param {string} userId - User ID to block
 * @returns {Promise<boolean>} True if successful
 */
async function blockUser(userId) {
    const url = `https://eksisozluk.com/userrelation/addrelation/${userId}?r=m`;
    console.log(`[Service Worker] 🔨 Blocking user ID: ${userId}`);
    console.log(`[Service Worker] URL: ${url}`);

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
    });

    console.log(`[Service Worker] Block response: ${response.status} ${response.statusText}`);

    // Check only status code - 200 means success
    if (response.status === 200) {
        console.log(`[Service Worker] ✅ Block successful (200 OK)`);
        return true;
    }

    // Handle specific error cases
    if (response.status === 401) {
        console.error(`[Service Worker] ❌ Not logged in (401)`);
        throw new Error('Not logged in');
    }

    if (response.status === 429) {
        console.error(`[Service Worker] ❌ Rate limited (429)`);
        throw new Error('Rate limited');
    }

    // Any other non-200 status is an error
    console.error(`[Service Worker] ❌ HTTP error: ${response.status}`);
    throw new Error(`HTTP ${response.status}`);
}

/**
 * Block user with retry logic
 * @param {string} userId - User ID
 * @param {number} maxRetries - Max retry attempts
 * @returns {Promise<Object>} {success: boolean, error?: string}
 */
async function blockUserWithRetry(userId, maxRetries = 3) {
    console.log(`[Service Worker] 🔁 Block with retry: userId=${userId}, maxRetries=${maxRetries}`);

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        console.log(`[Service Worker] Attempt ${attempt + 1}/${maxRetries}...`);

        try {
            const success = await blockUser(userId);
            if (success) {
                console.log(`[Service Worker] ✅ Success on attempt ${attempt + 1}`);
                return { success: true, userId };
            }

            console.warn(`[Service Worker] ⚠️ Block returned false on attempt ${attempt + 1}`);

            if (attempt < maxRetries - 1) {
                const waitTime = 1000 * Math.pow(2, attempt);
                console.log(`[Service Worker] Waiting ${waitTime}ms before retry...`);
                await sleep(waitTime);
            }
        } catch (error) {
            console.error(`[Service Worker] ❌ Attempt ${attempt + 1} failed:`, error.message);

            if (attempt === maxRetries - 1) {
                console.error(`[Service Worker] ❌ All retries exhausted`);
                return {
                    success: false,
                    userId,
                    error: error.message
                };
            }

            const waitTime = 1000 * Math.pow(2, attempt);
            console.log(`[Service Worker] Waiting ${waitTime}ms before retry...`);
            await sleep(waitTime);
        }
    }

    console.error(`[Service Worker] ❌ Max retries exceeded (should not reach here)`);
    return {
        success: false,
        userId,
        error: 'Max retries exceeded'
    };
}

/**
 * Sleep helper
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>}
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

console.log('[Kutsal Engel] Ready');

