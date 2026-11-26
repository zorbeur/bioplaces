const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const oldProductFns = `  const handleAddProduct = (newProd: Product) => {
    const updated = [newProd, ...products];
    setProducts(updated);
    localStorage.setItem('local_marche_products', JSON.stringify(updated));
    addLog(\`CULTURE AJOUTÉE : Le producteur "\${newProd.producer}" a mis en vente "\${newProd.name}" (\${newProd.price.toLocaleString('fr-FR')} FCFA).\`);
  };

  const handleUpdateProduct = (updatedProd: Product) => {
    const updated = products.map(p => p.id === updatedProd.id ? updatedProd : p);
    setProducts(updated);
    localStorage.setItem('local_marche_products', JSON.stringify(updated));
    addLog(\`TARIFICATION MISE À JOUR : Le prix ou le stock de "\${updatedProd.name}" a été modifié.\`);
  };

  const handleDeleteProduct = (productId: string) => {
    const found = products.find(p => p.id === productId);
    if (!found) return;
    const updated = products.filter(p => p.id !== productId);
    setProducts(updated);
    localStorage.setItem('local_marche_products', JSON.stringify(updated));
    addLog(\`RELICT CATALOGUE RETIRÉ : "\${found.name}" n'est plus à vendre sur le marché.\`);
  };`;

const newProductFns = `  const handleAddProduct = async (newProd: Product) => {
    try {
      const savedProd = await ProductService.create(newProd);
      const updated = [savedProd, ...products];
      setProducts(updated);
      addLog(\`CULTURE AJOUTÉE : Le producteur "\${savedProd.producer}" a mis en vente "\${savedProd.name}" (\${savedProd.price.toLocaleString('fr-FR')} FCFA).\`);
    } catch(e) {
      console.error(e);
      showToast("Erreur", "Impossible d'ajouter le produit", "alert");
    }
  };

  const handleUpdateProduct = async (updatedProd: Product) => {
    try {
      const savedProd = await ProductService.update(updatedProd.id, updatedProd);
      const updated = products.map(p => p.id === savedProd.id ? savedProd : p);
      setProducts(updated);
      addLog(\`TARIFICATION MISE À JOUR : Le prix ou le stock de "\${savedProd.name}" a été modifié.\`);
    } catch(e) {
      console.error(e);
      showToast("Erreur", "Impossible de mettre à jour le produit", "alert");
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await ProductService.delete(productId);
      const found = products.find(p => p.id === productId);
      if (!found) return;
      const updated = products.filter(p => p.id !== productId);
      setProducts(updated);
      addLog(\`RELICT CATALOGUE RETIRÉ : "\${found.name}" n'est plus à vendre sur le marché.\`);
    } catch(e) {
      console.error(e);
      showToast("Erreur", "Impossible de supprimer le produit", "alert");
    }
  };`;

code = code.replace(oldProductFns, newProductFns);
fs.writeFileSync('src/App.tsx', code);
