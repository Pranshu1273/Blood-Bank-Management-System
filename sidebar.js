// Renders the sidebar nav into #sidebarContainer and highlights the active page.
function renderSidebar(active) {
  const container = document.getElementById('sidebarContainer');
  if (!container) return;

  const items = [
    { key: 'dashboard', href: 'dashboard.html', label: 'Dashboard', icon: 'M3 13h4v7H3v-7Zm7-9h4v16h-4V4Zm7 5h4v11h-4V9Z' },
    { key: 'donors', href: 'donors.html', label: 'Donors', icon: 'M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5Zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5Z' },
    { key: 'hospitals', href: 'hospitals.html', label: 'Hospitals', icon: 'M12 2 2 7v13h6v-6h8v6h6V7L12 2Zm-1 6h2v2h2v2h-2v2h-2v-2H9v-2h2V8Z' },
    { key: 'stock', href: 'stock.html', label: 'Blood Stock', icon: 'M12 2s7 8.5 7 13.5A7 7 0 0 1 5 15.5C5 10.5 12 2 12 2Z' },
    { key: 'requests', href: 'requests.html', label: 'Blood Requests', icon: 'M4 4h16v12H7l-3 3V4Z' },
    { key: 'donations', href: 'donations.html', label: 'Donation History', icon: 'M12 21s-7-4.6-9.5-9C.6 8.6 2 5 5.5 5 8 5 9.5 6.8 12 9.5 14.5 6.8 16 5 18.5 5 22 5 23.4 8.6 21.5 12 19 16.4 12 21 12 21Z' },
    { key: 'reports', href: 'reports.html', label: 'Reports', icon: 'M4 19V5h2v14H4Zm7 0V9h2v10h-2Zm7 0V3h2v16h-2Z' }
  ];

  const navHtml = items.map(i => `
    <a href="${i.href}" class="${active === i.key ? 'active' : ''}">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="${i.icon}"/></svg>
      ${i.label}
    </a>`).join('');

  container.innerHTML = `
    <aside class="sidebar">
      <div class="sidebar-brand">
        <svg class="drop" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2C12 2 5 11.5 5 16A7 7 0 0 0 19 16C19 11.5 12 2 12 2Z" fill="#A61E32"/>
        </svg>
        <div>
          <span>LifeDrop</span>
          <small>Blood Bank System</small>
        </div>
      </div>
      <nav class="sidebar-nav">${navHtml}</nav>
      <div class="sidebar-footer">
        <div style="font-size:12.5px;color:#B8B2AC;margin-bottom:10px;">Signed in as<br><strong id="adminName" style="color:#EDEAE6;">Admin</strong></div>
        <button onclick="logout()">Log out</button>
      </div>
    </aside>`;

  initAdminName();
}
