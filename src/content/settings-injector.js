/**
 * Settings Page Injector - Inject Kutsal Engel settings into eksisozluk.com/ayarlar
 *
 * This script adds a new tab to the settings page where users can manage blocked users,
 * view statistics, and export/import their block list.
 */

const USERS_PER_PAGE = 5;
let currentPage = 1;
let blockedUsers = {};
let filteredUsers = [];
let searchQuery = '';

/**
 * Initialize the settings injector
 */
function initializeSettingsInjector() {
    // Check if we're on the settings page or like-blocker specific page
    if (!window.location.pathname.startsWith('/ayarlar')) {
        return;
    }


    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', handleSettingsPage);
    } else {
        handleSettingsPage();
    }
}

/**
* Handle settings page
*/
function handleSettingsPage() {
    injectSettingsTab();

    // Check if hash indicates like-blocker tab should be active
    if (window.location.hash === '#kutsal-engel' || window.location.hash === '#like-blocker') {
        activateLikeBlockerTab();
    }
}

/**
 * Inject the Kutsal Engel tab into the settings page
 */
function injectSettingsTab() {
    const settingsTabs = document.querySelector('#settings-tabs');
    const settingsAlternateNav = document.querySelector('#settings-alternate-nav select');

    if (!settingsTabs || !settingsAlternateNav) {
        console.warn('[Kutsal Engel] Settings tabs not found');
        return;
    }

    // Add tab to main navigation
    const tabItem = document.createElement('li');
    tabItem.innerHTML = '<a href="#kutsal-engel">kutsal engel</a>';
    settingsTabs.appendChild(tabItem);

    // Add option to dropdown navigation
    const option = document.createElement('option');
    option.value = '/ayarlar/like-blocker';
    option.textContent = 'kutsal engel';
    settingsAlternateNav.appendChild(option);

    // Listen for navigation to like-blocker tab
    tabItem.querySelector('a').addEventListener('click', (e) => {
        e.preventDefault();
        window.location.hash = '#kutsal-engel';
        activateLikeBlockerTab();
    });

    // Handle dropdown navigation
    settingsAlternateNav.addEventListener('change', (e) => {
        if (e.target.value === '/ayarlar/like-blocker') {
            e.preventDefault();
            window.location.hash = '#kutsal-engel';
            activateLikeBlockerTab();
        }
    });

}

/**
 * Activate the Kutsal Engel tab and show its content
 */
function activateLikeBlockerTab() {
    // Update active tab
    const allTabs = document.querySelectorAll('#settings-tabs li');
    allTabs.forEach(tab => tab.classList.remove('active'));

    const likeBlockerTab = Array.from(allTabs).find(tab =>
        tab.querySelector('a')?.getAttribute('href') === '#kutsal-engel'
    );
    if (likeBlockerTab) {
        likeBlockerTab.classList.add('active');
    }

    // Update dropdown
    const dropdown = document.querySelector('#settings-alternate-nav select');
    if (dropdown) {
        dropdown.value = '/ayarlar/like-blocker';
    }

    // Replace content with Kutsal Engel settings
    const contentBody = document.querySelector('#content-body');
    if (!contentBody) {
        console.warn('[Kutsal Engel] Content body not found');
        return;
    }

    // Load blocked users and render
    loadBlockedUsers().then(() => {
        renderLikeBlockerContent(contentBody);
        setupEventListeners();
    });
}

/**
 * Load blocked users from storage
 */
async function loadBlockedUsers() {
    return new Promise((resolve) => {
        chrome.storage.local.get(['blockedUsers'], (result) => {
            blockedUsers = result.blockedUsers || {};
            filteredUsers = Object.keys(blockedUsers);
            resolve();
        });
    });
}

/**
 * Check if dark mode is enabled
 */
function isDarkMode() {
    const displayPreference = document.querySelector('.display-preference');
    if (displayPreference) {
        return displayPreference.textContent.includes('gece modunu kapat');
    }
    return false;
}

/**
 * Get table styles based on dark mode
 */
function getTableStyles() {
    const darkMode = isDarkMode();

    if (darkMode) {
        return {
            table: 'width: 100%; border-collapse: collapse; font-size: 13px; background: #fff; color: #1d1d1d;',
            header: 'border-bottom: 2px solid #e0e0e0; text-align: left; background: #f8f8f8;',
            cell: 'padding: 8px; border-bottom: 1px solid #f0f0f0;',
            userLink: 'color: #53ae45; text-decoration: none;',
            entryTitle: 'color: #1d1d1d; text-decoration: none; font-size: 11px; line-height: 1.3;',
            entryId: 'color: #999; text-decoration: none; font-size: 9px; font-family: "Courier New", monospace;',
            date: 'font-size: 11px; color: #666;',
            unblockBtn: 'padding: 4px 16px; font-size: 11px; background: #e74c3c; color: white; border: none; border-radius: 3px; cursor: pointer; white-space: nowrap;'
        };
    } else {
        return {
            table: 'width: 100%; border-collapse: collapse; font-size: 13px;',
            header: 'border-bottom: 2px solid #e0e0e0; text-align: left;',
            cell: 'padding: 8px; border-bottom: 1px solid #f0f0f0;',
            userLink: 'color: #53ae45; text-decoration: none;',
            entryTitle: 'color: #1d1d1d; text-decoration: none; font-size: 11px; line-height: 1.3;',
            entryId: 'color: #999; text-decoration: none; font-size: 9px; font-family: "Courier New", monospace;',
            date: 'font-size: 11px; color: #666;',
            unblockBtn: 'padding: 4px 16px; font-size: 11px; background: #e74c3c; color: white; border: none; border-radius: 3px; cursor: pointer; white-space: nowrap;'
        };
    }
}

/**
 * Render the Kutsal Engel settings content
 */
function renderLikeBlockerContent(contentBody) {
    const totalBlocked = Object.keys(blockedUsers).length;
    const startIndex = (currentPage - 1) * USERS_PER_PAGE;
    const endIndex = Math.min(startIndex + USERS_PER_PAGE, filteredUsers.length);
    const totalPages = Math.ceil(filteredUsers.length / USERS_PER_PAGE);
    const tableStyles = getTableStyles();

    contentBody.innerHTML = `
        <h1>kutsal engel ayarları</h1>
        <ul id="settings-tabs" class="tabs">
            <li><a href="/ayarlar/tercihler">tercihler</a></li>
            <li><a href="/ayarlar/sifre">şifre</a></li>
            <li><a href="/ayarlar/email">e-mail</a></li>
            <li><a href="/ayarlar/kullanici-adi">kullanıcı adı</a></li>
            <li><a href="/ayarlar/kisisel">kişisel</a></li>
            <li><a href="/ayarlar/kaydi-kapat">hesabı kapat</a></li>
            <li><a href="/ayarlar/yedek">yedek</a></li>
            <li class="active"><a href="#kutsal-engel">kutsal engel</a></li>
        </ul>
        <div id="settings-alternate-nav">
            <p>
                <select>
                    <option value="/ayarlar/tercihler">tercihler</option>
                    <option value="/ayarlar/sifre">şifre</option>
                    <option value="/ayarlar/email">e-mail</option>
                    <option value="/ayarlar/kullanici-adi">kullanıcı adı</option>
                    <option value="/ayarlar/kisisel">kişisel</option>
                    <option value="/ayarlar/kaydi-kapat">hesabı kapat</option>
                    <option value="/ayarlar/yedek">yedek</option>
                    <option value="/ayarlar/like-blocker" selected>kutsal engel</option>
                </select>
            </p>
        </div>

        <div class="like-blocker-content">
            <fieldset class="vertical" style="margin-bottom: 20px;">
                <legend>istatistik</legend>
                <div style="padding: 10px 0;">
                    <p style="margin: 5px 0;"><strong>toplam engellenen:</strong> ${totalBlocked} kullanıcı</p>
                    <p style="margin: 5px 0; font-size: 11px; color: #999;">entry sayfalarında "hepsini yok et" butonu ile toplu engelleme yapabilirsiniz</p>
                </div>
            </fieldset>

            <fieldset class="vertical">
                <legend>engellenen kullanıcılar</legend>
                <div style="padding: 10px 0;">
                    <div style="margin-bottom: 15px; display: flex; gap: 10px; align-items: center;">
                        <input
                        type="text"
                        id="like-blocker-search"
                        placeholder="kullanıcı adı, entry başlığı veya id ara..."
                        style="flex: 1; padding: 6px 10px; font-size: 13px; border: 1px solid #ccc; border-radius: 3px;"
                        >
                        <button id="like-blocker-refresh" class="btn" style="padding: 6px 15px;">🔄 yenile</button>
                        <button id="like-blocker-export" class="btn" style="padding: 6px 15px;">dışa aktar</button>
                        <button id="like-blocker-import" class="btn" style="padding: 6px 15px;">içe aktar</button>
                    </div>

                    ${totalBlocked === 0 ? `
                        <div style="text-align: center; padding: 40px 20px; color: #999;">
                            <p style="font-size: 24px; margin-bottom: 10px;">¯\\_(ツ)_/¯</p>
                            <p style="margin: 5px 0;">henüz engellenmiş kullanıcı yok</p>
                            <p style="font-size: 11px; margin: 5px 0;">bir entry'nin favorileyen kullanıcılarını toplu engellemek için entry sayfasında "hepsini yok et" butonunu kullanın.</p>
                        </div>
                    ` : `
                        <div style="margin-bottom: 10px; font-size: 11px; color: #999;">
                            gösterilen: ${startIndex + 1}-${endIndex} / ${filteredUsers.length} kullanıcı
                        </div>
                        <table id="like-blocker-table" style="${tableStyles.table}">
                            <thead>
                                <tr style="${tableStyles.header}">
                                    <th style="${tableStyles.cell} font-weight: bold;">kullanıcı</th>
                                    <th style="${tableStyles.cell} font-weight: bold;">kaynak</th>
                                    <th style="${tableStyles.cell} font-weight: bold;">tarih</th>
                                    <th style="${tableStyles.cell} width: 80px;"></th>
                                </tr>
                            </thead>
                            <tbody>
                                ${renderUserRows(tableStyles)}
                            </tbody>
                        </table>

                        ${totalPages > 1 ? `
                        <style>
                            .pagination-btn:not(:disabled):hover {
                                background: #f8f9fa !important;
                                border-color: #53ae45 !important;
                                box-shadow: 0 1px 3px rgba(0,0,0,0.1) !important;
                                transform: translateY(-1px);
                            }
                        </style>
                        <div id="like-blocker-pagination" style="margin-top: 20px; display: flex; justify-content: center; align-items: center; gap: 8px;">
                            <button class="pagination-btn" data-action="first" ${currentPage === 1 ? 'disabled' : ''}
                            style="padding: 8px 12px; font-size: 12px; font-weight: 500; background: ${currentPage === 1 ? '#f5f5f5' : '#fff'};
                        color: ${currentPage === 1 ? '#ccc' : '#53ae45'}; border: 1px solid #e0e0e0; border-radius: 6px;
                        cursor: ${currentPage === 1 ? 'not-allowed' : 'pointer'}; transition: all 0.2s ease;">İlk</button>
                        <button class="pagination-btn" data-action="prev" ${currentPage === 1 ? 'disabled' : ''}
                            style="padding: 8px 12px; font-size: 12px; font-weight: 500; background: ${currentPage === 1 ? '#f5f5f5' : '#fff'};
                        color: ${currentPage === 1 ? '#ccc' : '#53ae45'}; border: 1px solid #e0e0e0; border-radius: 6px;
                        cursor: ${currentPage === 1 ? 'not-allowed' : 'pointer'}; transition: all 0.2s ease;">Önceki</button>
                        <div style="display: flex; align-items: center; gap: 4px; padding: 8px 16px; background: #f8f9fa; border-radius: 6px; font-size: 12px; font-weight: 500; color: #666;">
                                <span>${currentPage}</span>
                                    <span style="color: #ccc;">/</span>
                                    <span>${totalPages}</span>
                                </div>
                                <button class="pagination-btn" data-action="next" ${currentPage === totalPages ? 'disabled' : ''}
                                    style="padding: 8px 12px; font-size: 12px; font-weight: 500; background: ${currentPage === totalPages ? '#f5f5f5' : '#fff'};
                                    color: ${currentPage === totalPages ? '#ccc' : '#53ae45'}; border: 1px solid #e0e0e0; border-radius: 6px;
                                    cursor: ${currentPage === totalPages ? 'not-allowed' : 'pointer'}; transition: all 0.2s ease;">Sonraki</button>
                            <button class="pagination-btn" data-action="last" ${currentPage === totalPages ? 'disabled' : ''}
                        style="padding: 8px 12px; font-size: 12px; font-weight: 500; background: ${currentPage === totalPages ? '#f5f5f5' : '#fff'};
                        color: ${currentPage === totalPages ? '#ccc' : '#53ae45'}; border: 1px solid #e0e0e0; border-radius: 6px;
                        cursor: ${currentPage === totalPages ? 'not-allowed' : 'pointer'}; transition: all 0.2s ease;">Son</button>
                        </div>
                        ` : ''}
                    `}
                </div>
            </fieldset>

            <div style="margin-top: 20px; padding: 15px; background: #f8f8f8; border-radius: 5px; font-size: 11px; color: #666;">
                <p style="margin: 5px 0;">made with ❤️ by <a href="https://github.com/h4yfans" target="_blank" style="color: #53ae45; text-decoration: none;">h4yfans</a> in <a href="https://github.com/h4yfans/kutsal-engel" target="_blank" style="color: #53ae45; text-decoration: none;">kutsal-engel</a></p>
            </div>
        </div>

        <input type="file" id="like-blocker-import-input" style="display: none;" accept=".json">
    `;
}

/**
 * Render user rows for the table
 */
function renderUserRows(tableStyles) {
    const startIndex = (currentPage - 1) * USERS_PER_PAGE;
    const endIndex = Math.min(startIndex + USERS_PER_PAGE, filteredUsers.length);
    const pageUsers = filteredUsers.slice(startIndex, endIndex);

    return pageUsers.map(username => {
        const user = blockedUsers[username];
        const date = new Date(user.blockedAt);
        const dateStr = date.toLocaleDateString('tr-TR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });

        // Handle source
        let sourceHtml = '-';
        if (user.source && user.source.startsWith('entry-')) {
            const entryId = user.source.replace('entry-', '');
            const entryTitle = user.entryTitle || '';
            const entryUrl = user.entryUrl || '';

            sourceHtml = '<div style="display: flex; flex-direction: column; gap: 3px;">';

            if (entryTitle && entryUrl) {
                sourceHtml += `<a href="https://eksisozluk.com${entryUrl}" target="_blank" style="${tableStyles.entryTitle}">${entryTitle}</a>`;
            } else if (entryTitle) {
                sourceHtml += `<span style="${tableStyles.entryTitle}">${entryTitle}</span>`;
            }

            sourceHtml += `<a href="https://eksisozluk.com/entry/${entryId}" target="_blank" style="${tableStyles.entryId}">#${entryId}</a>`;
            sourceHtml += '</div>';
        } else if (user.source === 'manual') {
            sourceHtml = '<span style="font-size: 11px; color: #999;">manuel</span>';
        }

        return `
            <tr style="border-bottom: 1px solid #f0f0f0;">
                <td style="${tableStyles.cell}">
                    <a href="https://eksisozluk.com/biri/${username}" target="_blank" style="${tableStyles.userLink}">${username}</a>
                </td>
                <td style="${tableStyles.cell} font-size: 11px;">
                    ${sourceHtml}
                </td>
                <td style="${tableStyles.cell} ${tableStyles.date}">
                    ${dateStr}
                </td>
                <td style="${tableStyles.cell} text-align: right;">
                    <button class="unblock-btn" data-username="${username}" style="${tableStyles.unblockBtn}">engeli kaldır</button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    // Search
    const searchInput = document.getElementById('like-blocker-search');
    if (searchInput) {
        searchInput.addEventListener('input', handleSearch);
    }

    // Export
    const exportBtn = document.getElementById('like-blocker-export');
    if (exportBtn) {
        exportBtn.addEventListener('click', handleExport);
    }

    // Refresh
    const refreshBtn = document.getElementById('like-blocker-refresh');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', handleRefresh);
    }

    // Import
    const importBtn = document.getElementById('like-blocker-import');
    if (importBtn) {
        importBtn.addEventListener('click', handleImport);
    }

    const importInput = document.getElementById('like-blocker-import-input');
    if (importInput) {
        importInput.addEventListener('change', handleImportFile);
    }

    // Unblock buttons
    const unblockButtons = document.querySelectorAll('.unblock-btn');
    unblockButtons.forEach(btn => {
        btn.addEventListener('click', handleUnblock);
    });

    // Pagination
    const paginationButtons = document.querySelectorAll('.pagination-btn');
    paginationButtons.forEach(btn => {
        btn.addEventListener('click', handlePagination);
    });

    // Handle dropdown navigation (back to other settings)
    const dropdown = document.querySelector('#settings-alternate-nav select');
    if (dropdown) {
        dropdown.addEventListener('change', (e) => {
            if (e.target.value === '/ayarlar/like-blocker') {
                e.preventDefault();
                window.location.hash = '#kutsal-engel';
                // Since it's already active, maybe no need to activate again
            } else {
                window.location.href = e.target.value;
            }
        });
    }

    // Handle tab navigation (back to other settings)
    const tabs = document.querySelectorAll('#settings-tabs li a');
    tabs.forEach(tab => {
        if (tab.getAttribute('href') === '#kutsal-engel') {
            // Prevent navigation for kutsal engel tab
            tab.addEventListener('click', (e) => {
                e.preventDefault();
                window.location.hash = '#kutsal-engel';
            });
        } else {
            tab.addEventListener('click', (e) => {
                window.location.href = tab.getAttribute('href');
            });
        }
    });
}

/**
 * Handle search input
 */
function handleSearch(event) {
    searchQuery = event.target.value.trim().toLowerCase();

    if (searchQuery === '') {
        filteredUsers = Object.keys(blockedUsers);
    } else {
        filteredUsers = Object.keys(blockedUsers).filter(username => {
            const user = blockedUsers[username];

            // Search in username
            if (username.toLowerCase().includes(searchQuery)) {
                return true;
            }

            // Search in entry title
            if (user.entryTitle && user.entryTitle.toLowerCase().includes(searchQuery)) {
                return true;
            }

            // Search in source
            if (user.source && user.source.toLowerCase().includes(searchQuery)) {
                return true;
            }

            // Search in entry ID
            if (user.source && user.source.startsWith('entry-')) {
                const entryId = user.source.replace('entry-', '');
                if (entryId.includes(searchQuery)) {
                    return true;
                }
            }

            return false;
        });
    }

    currentPage = 1;
    const contentBody = document.querySelector('#content-body');
    if (contentBody) {
        renderLikeBlockerContent(contentBody);
        setupEventListeners();
    }
}

/**
* Handle refresh
*/
function handleRefresh() {
    // Reload blocked users from storage
    chrome.storage.local.get(['blockedUsers'], (result) => {
        blockedUsers = result.blockedUsers || {};
        filteredUsers = Object.keys(blockedUsers);

        // Reset to first page
        currentPage = 1;

        // Clear search
        const searchInput = document.getElementById('like-blocker-search');
        if (searchInput) {
            searchInput.value = '';
        }

        // Re-render content
        const contentBody = document.querySelector('#content-body');
        if (contentBody) {
            renderLikeBlockerContent(contentBody);
            setupEventListeners();
        }
    });
}

/**
 * Handle export
 */
function handleExport() {
    const dataStr = JSON.stringify({ blockedUsers }, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `eksisozluk-blocked-users-${Date.now()}.json`;
    link.click();

    URL.revokeObjectURL(url);
}

/**
 * Handle import button click
 */
function handleImport() {
    const input = document.getElementById('like-blocker-import-input');
    if (input) {
        input.click();
    }
}

/**
 * Handle import file selection
 */
function handleImportFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);

            if (!data.blockedUsers || typeof data.blockedUsers !== 'object') {
                alert('geçersiz dosya formatı');
                return;
            }

            // Merge with existing blocked users
            const newBlockedUsers = { ...blockedUsers, ...data.blockedUsers };

            chrome.storage.local.set({ blockedUsers: newBlockedUsers }, () => {
                blockedUsers = newBlockedUsers;
                filteredUsers = Object.keys(blockedUsers);
                currentPage = 1;

                const contentBody = document.querySelector('#content-body');
                if (contentBody) {
                    renderLikeBlockerContent(contentBody);
                    setupEventListeners();
                }

                alert(`${Object.keys(data.blockedUsers).length} kullanıcı içe aktarıldı`);
            });
        } catch (error) {
            alert('dosya okuma hatası: ' + error.message);
        }
    };

    reader.readAsText(file);
    event.target.value = '';
}

/**
 * Handle unblock button click
 */
async function handleUnblock(event) {
    const username = event.target.getAttribute('data-username');
    if (!username) return;



    const user = blockedUsers[username];
    if (!user || !user.userId) {
        console.warn('[Kutsal Engel] User ID not found for:', username);
        alert('kullanıcı id bulunamadı');
        return;
    }

    // Show loading state
    event.target.disabled = true;
    event.target.textContent = 'kaldırılıyor...';

    try {
        // Send message to service worker to unblock
        const response = await new Promise((resolve, reject) => {
            chrome.runtime.sendMessage({
                action: 'unblockUser',
                userId: user.userId,
                username: username
            }, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                } else {
                    resolve(response);
                }
            });
        });

        if (response.success) {
            // Remove from local data
            delete blockedUsers[username];
            filteredUsers = filteredUsers.filter(u => u !== username);

            // Adjust current page if necessary
            const totalPages = Math.ceil(filteredUsers.length / USERS_PER_PAGE);
            if (currentPage > totalPages && totalPages > 0) {
                currentPage = totalPages;
            }
            if (filteredUsers.length === 0) {
                currentPage = 1;
            }

            // Re-render
            const contentBody = document.querySelector('#content-body');
            if (contentBody) {
                renderLikeBlockerContent(contentBody);
                setupEventListeners();
            }
        } else {
            alert('eksisozluk limitlerine ulastik, az sonra tekrar dene: ' + (response.error || 'bilinmeyen hata'));
            event.target.disabled = false;
            event.target.textContent = 'engeli kaldır';
        }
    } catch (error) {
        alert('hata: ' + error.message);
        event.target.disabled = false;
        event.target.textContent = 'engeli kaldır';
    }
}

/**
 * Handle pagination button click
 */
function handlePagination(event) {
    const action = event.target.getAttribute('data-action');
    const totalPages = Math.ceil(filteredUsers.length / USERS_PER_PAGE);

    switch (action) {
        case 'first':
            currentPage = 1;
            break;
        case 'prev':
            currentPage = Math.max(1, currentPage - 1);
            break;
        case 'next':
            currentPage = Math.min(totalPages, currentPage + 1);
            break;
        case 'last':
            currentPage = totalPages;
            break;
    }

    const contentBody = document.querySelector('#content-body');
    if (contentBody) {
        renderLikeBlockerContent(contentBody);
        setupEventListeners();

        // Scroll to top of content
        contentBody.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// Initialize when script loads
initializeSettingsInjector();