requireAuth();
renderSidebar('hospitals');

let hospitalsCache = [];

async function loadHospitals() {
  try {
    const search = document.getElementById('searchInput').value.trim();
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    const { data } = await apiFetch(`/hospitals?${params.toString()}`);
    hospitalsCache = data;
    renderHospitalTable(data);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderHospitalTable(hospitals) {
  const tbody = document.getElementById('hospitalTableBody');
  if (hospitals.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--ink-soft);padding:30px;">No hospitals found.</td></tr>`;
    return;
  }
  tbody.innerHTML = hospitals.map(h => `
    <tr>
      <td class="mono">#${h.Hospital_ID}</td>
      <td>${escapeHtml(h.Hospital_Name)}</td>
      <td>${escapeHtml(h.Address)}</td>
      <td class="mono">${escapeHtml(h.Contact_Number)}</td>
      <td>${escapeHtml(h.Email || '—')}</td>
      <td class="actions-cell">
        <button class="btn btn-secondary btn-sm" onclick="editHospital(${h.Hospital_ID})">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteHospital(${h.Hospital_ID})">Delete</button>
      </td>
    </tr>
  `).join('');
}

document.getElementById('searchInput').addEventListener('input', () => {
  clearTimeout(window._hospitalDebounce);
  window._hospitalDebounce = setTimeout(loadHospitals, 300);
});

function openHospitalModal() {
  document.getElementById('hospitalModalTitle').textContent = 'Add hospital';
  document.getElementById('hospitalForm').reset();
  document.getElementById('hospitalId').value = '';
  document.getElementById('hospitalModal').classList.add('open');
}

function closeHospitalModal() {
  document.getElementById('hospitalModal').classList.remove('open');
}

function editHospital(id) {
  const h = hospitalsCache.find(x => x.Hospital_ID === id);
  if (!h) return;
  document.getElementById('hospitalModalTitle').textContent = 'Edit hospital';
  document.getElementById('hospitalId').value = h.Hospital_ID;
  document.getElementById('hospitalName').value = h.Hospital_Name;
  document.getElementById('hospitalAddress').value = h.Address;
  document.getElementById('hospitalContact').value = h.Contact_Number;
  document.getElementById('hospitalEmail').value = h.Email || '';
  document.getElementById('hospitalModal').classList.add('open');
}

document.getElementById('hospitalForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('hospitalId').value;
  const payload = {
    hospitalName: document.getElementById('hospitalName').value.trim(),
    address: document.getElementById('hospitalAddress').value.trim(),
    contactNumber: document.getElementById('hospitalContact').value.trim(),
    email: document.getElementById('hospitalEmail').value.trim()
  };
  try {
    if (id) {
      await apiFetch(`/hospitals/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Hospital updated.', 'success');
    } else {
      await apiFetch('/hospitals', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Hospital added.', 'success');
    }
    closeHospitalModal();
    loadHospitals();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function deleteHospital(id) {
  if (!confirm('Delete this hospital? This also removes its request history.')) return;
  try {
    await apiFetch(`/hospitals/${id}`, { method: 'DELETE' });
    showToast('Hospital deleted.', 'success');
    loadHospitals();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

loadHospitals();
