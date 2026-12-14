if (renderPanel('seller', 'buka-toko')) {
  document.getElementById('form-store').onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('form-error');
    errEl.textContent = '';
    
    const body = {
      name: document.getElementById('name').value,
      city: document.getElementById('city').value,
      bio: document.getElementById('bio').value,
    };

    try {
      const res = await api('/seller/store', { method: 'POST', body });
      toast(res.message);
      setTimeout(() => { location.href = 'product-form.html'; }, 1000);
    } catch (err) {
      errEl.textContent = err.message;
    }
  };
}