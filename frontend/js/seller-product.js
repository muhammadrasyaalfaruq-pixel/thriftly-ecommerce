if (renderPanel('seller', 'produk')) {
  document.getElementById('form-product').onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('form-error');
    errEl.textContent = '';

    const formData = new FormData();
    formData.append('name', document.getElementById('name').value);
    formData.append('category_id', document.getElementById('category_id').value);
    formData.append('brand_id', document.getElementById('brand_id').value);
    formData.append('price', document.getElementById('price').value);
    formData.append('size', document.getElementById('size').value);
    formData.append('condition_label', document.getElementById('condition_label').value);
    formData.append('description', document.getElementById('description').value);
    const negotiable = document.getElementById('nego')?.checked ?? false;
    formData.set('is_negotiable', negotiable ? '1' : '0');

    const files = document.getElementById('images').files;
    for (let i = 0; i < files.length; i++) {
      formData.append('images', files[i]);
    }

    try {
      const headers = { Authorization: 'Bearer ' + Auth.token };
      const res = await fetch(API + '/seller/products', {
        method: 'POST',
        headers,
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Gagal tambah produk');

      toast(data.message);
      setTimeout(() => { location.href = '../index.html'; }, 1000);
    } catch (err) {
      errEl.textContent = err.message;
    }
  };
}