requireAuth();
renderSidebar('donors');

let donorsCache = [];

async function loadDonors() {
  try {
    const search = document.getElementById('searchInput').value.trim();
    const bloodGroup = document.getElementById('filterBloodGroup').value;
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (bloodGroup) params.set('bloodGroup', bloodGroup);

    const { data } = await apiFetch(`/donors?${params.toString()}`);
    donorsCache = data;
    renderDonorTable(data);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderDonorTable(donors) {
  const tbody = document.getElementById('donorTableBody');
  if (donors.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--ink-soft);padding:30px;">No donors found.</td></tr>`;
    return;
  }
  tbody.innerHTML = donors.map(d => `
    <tr>
      <td class="mono">#${d.Donor_ID}</td>
      <td>${escapeHtml(d.Name)}</td>
      <td>${d.Age}</td>
      <td>${d.Gender}</td>
      <td>${bloodGroupBadge(d.Blood_Group)}</td>
      <td class="mono">${escapeHtml(d.Phone_Number)}</td>
      <td>${formatDate(d.Last_Donation_Date)}</td>
      <td class="actions-cell">
        <button class="btn btn-secondary btn-sm" onclick='openDonationModal(${d.Donor_ID}, ${JSON.stringify(d.Name)})'>Donate</button>
        <button class="btn btn-secondary btn-sm" onclick="editDonor(${d.Donor_ID})">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteDonor(${d.Donor_ID})">Delete</button>
      </td>
    </tr>
  `).join('');
}

document.getElementById('searchInput').addEventListener('input', debounce(loadDonors, 300));
document.getElementById('filterBloodGroup').addEventListener('change', loadDonors);

function debounce(fn, delay) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
}

// ---------- Add/Edit modal ----------
function openDonorModal() {
  document.getElementById('donorModalTitle').textContent = 'Add donor';
  document.getElementById('donorForm').reset();
  document.getElementById('donorId').value = '';
  document.getElementById('donorModal').classList.add('open');
}

function closeDonorModal() {
  document.getElementById('donorModal').classList.remove('open');
}

function editDonor(id) {
  const donor = donorsCache.find(d => d.Donor_ID === id);
  if (!donor) return;
  document.getElementById('donorModalTitle').textContent = 'Edit donor';
  document.getElementById('donorId').value = donor.Donor_ID;
  document.getElementById('donorName').value = donor.Name;
  document.getElementById('donorAge').value = donor.Age;
  document.getElementById('donorGender').value = donor.Gender;
  document.getElementById('donorBloodGroup').value = donor.Blood_Group;
  document.getElementById('donorPhone').value = donor.Phone_Number;
  document.getElementById('donorAddress').value = donor.Address || '';
  document.getElementById('donorModal').classList.add('open');
}

document.getElementById('donorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('donorId').value;
  const payload = {
    name: document.getElementById('donorName').value.trim(),
    age: Number(document.getElementById('donorAge').value),
    gender: document.getElementById('donorGender').value,
    bloodGroup: document.getElementById('donorBloodGroup').value,
    phoneNumber: document.getElementById('donorPhone').value.trim(),
    address: document.getElementById('donorAddress').value.trim()
  };

  try {
    if (id) {
      await apiFetch(`/donors/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Donor updated.', 'success');
    } else {
      await apiFetch('/donors', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Donor added.', 'success');
    }
    closeDonorModal();
    loadDonors();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

async function deleteDonor(id) {
  if (!confirm('Delete this donor? This also removes their donation history.')) return;
  try {
    await apiFetch(`/donors/${id}`, { method: 'DELETE' });
    showToast('Donor deleted.', 'success');
    loadDonors();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ---------- Record donation modal ----------
function openDonationModal(donorId, name) {
  document.getElementById('donationForm').reset();
  document.getElementById('donationDonorId').value = donorId;
  document.getElementById('donationDonorLabel').textContent = `Donor: ${name} (#${donorId})`;
  document.getElementById('donationDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('donationModal').classList.add('open');
}

function closeDonationModal() {
  document.getElementById('donationModal').classList.remove('open');
}

document.getElementById('donationForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    donorId: Number(document.getElementById('donationDonorId').value),
    unitsDonated: Number(document.getElementById('donationUnits').value),
    donationDate: document.getElementById('donationDate').value
  };
  try {
    const res = await apiFetch('/donations', { method: 'POST', body: JSON.stringify(payload) });
    showToast(res.message, 'success');
    closeDonationModal();
    loadDonors();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

loadDonors();
