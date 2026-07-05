requireAuth();
renderSidebar('donations');

async function loadDonations() {
  try {
    const { data } = await apiFetch('/donations');
    const tbody = document.getElementById('donationTableBody');
    if (data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--ink-soft);padding:30px;">No donations recorded yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = data.map(d => `
      <tr>
        <td class="mono">#${d.Donation_ID}</td>
        <td>${escapeHtml(d.Donor_Name)}</td>
        <td>${bloodGroupBadge(d.Blood_Group)}</td>
        <td class="mono">${escapeHtml(d.Phone_Number)}</td>
        <td class="mono">${d.Units_Donated}</td>
        <td>${formatDate(d.Donation_Date)}</td>
        <td class="actions-cell"><button class="btn btn-danger btn-sm" onclick="deleteDonation(${d.Donation_ID})">Delete</button></td>
      </tr>
    `).join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteDonation(id) {
  if (!confirm('Delete this donation record? Stock will be adjusted accordingly.')) return;
  try {
    await apiFetch(`/donations/${id}`, { method: 'DELETE' });
    showToast('Donation record deleted.', 'success');
    loadDonations();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

loadDonations();
