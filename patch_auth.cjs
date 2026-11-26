const fs = require('fs');
let code = fs.readFileSync('src/components/AuthPanel.tsx', 'utf8');

// import AuthService
code = code.replace(
  "import React, { useState } from 'react';",
  "import React, { useState } from 'react';\nimport { AuthService } from '../services/api';"
);

// handle login rewrite
const oldLogin = `  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email || !password) {
      setError('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    if (isRegisterMode) {
      if (!name) {
        setError('Veuillez indiquer votre nom complet.');
        return;
      }

      if (role === 'seller' && (!producerName || !productionPlace)) {
        setError('Les producteurs doivent spécifier le nom de leur ferme et leur adresse.');
        return;
      }

      if (role === 'driver') {
        if (!vehicleModel) {
          setError('Le modèle de votre véhicule de service est requis.');
          return;
        }
        if (!idVerified) {
          setError('Veuillez cliquer pour effectuer la vérification de sécurité / d\\'identité.');
          return;
        }
      }

      const existing = registeredUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (existing) {
        setError('Cette adresse email est déjà associée à un compte existant.');
        return;
      }

      const newUser: UserType = {
        id: \`user-\${Date.now()}\`,
        name,
        email: email.toLowerCase(),
        role,
        producerName: role === 'seller' ? producerName : undefined,
        productionPlace: role === 'seller' ? productionPlace : undefined,
        driverProfile: role === 'driver' ? {
          vehicleModel,
          vehicleType: 'bike',
          vehiclePlate: 'CI-VELO-123',
          vehiclePaperName: 'docs_provisoires.pdf',
          identityDocName: 'piece_identite_provisoire.jpg',
          idVerified: true,
          isApproved: true,
          driverId: \`DRV-\${Math.random().toString(36).substring(3, 7).toUpperCase()}-\${Math.random().toString(36).substring(2, 4).toUpperCase()}\`
        } : undefined,
        joinedAt: new Date().toISOString(),
        avatarUrl: \`https://api.dicebear.com/7.x/adventurer/svg?seed=\${name}\`
      };

      onRegisterUser(newUser);
      setSuccessMsg(\`Compte \${role.toUpperCase()} créé avec succès ! Authentification en cours...\`);
      
      setTimeout(() => {
        onLoginSuccess(newUser);
        onClose();
      }, 1200);

    } else {
      const user = registeredUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (user) {
        if (user.isBanned) {
          setError("Ce compte a été suspendu par l'administration.");
          return;
        }
        setSuccessMsg(\`Authentification réussie. Bon retour \${user.name}...\`);
        setTimeout(() => {
          onLoginSuccess(user);
          onClose();
        }, 1200);
      } else {
        setError('Adresse email ou mot de passe incorrect.');
      }
    }
  };`;

const newLogin = `  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email || !password) {
      setError('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    if (isRegisterMode) {
      if (!name) {
        setError('Veuillez indiquer votre nom complet.');
        return;
      }
      if (role === 'seller' && (!producerName || !productionPlace)) {
        setError('Les producteurs doivent spécifier le nom de leur ferme et leur adresse.');
        return;
      }
      if (role === 'driver') {
        if (!vehicleModel) {
          setError('Le modèle de votre véhicule de service est requis.');
          return;
        }
        if (!idVerified) {
          setError('Veuillez vérifier votre identité.');
          return;
        }
      }

      try {
        const resUser = await AuthService.register({
          name,
          email: email.toLowerCase(),
          password,
          role,
          producerName: role === 'seller' ? producerName : undefined,
          productionPlace: role === 'seller' ? productionPlace : undefined,
          driverProfile: role === 'driver' ? {
            vehicleModel,
            vehicleType: 'bike',
            vehiclePlate: 'CI-VELO-123',
            vehiclePaperName: 'docs_provisoires.pdf',
            identityDocName: 'piece_identite_provisoire.jpg',
            idVerified: true,
            isApproved: true,
            driverId: \`DRV-\${Math.random().toString(36).substring(3, 7).toUpperCase()}-\${Math.random().toString(36).substring(2, 4).toUpperCase()}\`
          } : undefined
        });
        
        setSuccessMsg(\`Compte \${role.toUpperCase()} créé avec succès ! Authentification en cours...\`);
        setTimeout(() => {
          onLoginSuccess(resUser);
          onClose();
        }, 1200);
      } catch (err: any) {
        setError(err.message || "Erreur d'inscription.");
      }
    } else {
      try {
        const resUser = await AuthService.login({
          email: email.toLowerCase(),
          password
        });
        setSuccessMsg(\`Authentification réussie. Bon retour \${resUser.name}...\`);
        setTimeout(() => {
          onLoginSuccess(resUser);
          onClose();
        }, 1200);
      } catch (err: any) {
        setError(err.message || 'Adresse email ou mot de passe incorrect.');
      }
    }
  };`;

// Demo login replace
const oldDemo = `  const handleDemoLogin = (demo: typeof DEMO_ACCOUNTS[0]) => {
    // Find or create demo user
    let existing = registeredUsers.find(u => u.email === demo.email);
    if (!existing) {
      existing = {
        id: demo.email.replace(/[@.]/g, '-'),
        email: demo.email,
        name: demo.name,
        role: demo.role,
        producerName: 'producerName' in demo ? demo.producerName : undefined,
        productionPlace: 'productionPlace' in demo ? demo.productionPlace : undefined,
        joinedAt: new Date().toISOString(),
        avatarUrl: \`https://api.dicebear.com/7.x/adventurer/svg?seed=\${demo.name}\`,
        driverProfile: demo.role === 'driver' ? {
          vehicleModel: 'Triporteur Royal Sahélien v3',
          vehicleType: 'cargo_bike',
          vehiclePlate: 'ABJ-893-CI',
          vehiclePaperName: 'autorisation_triporteur_traore.pdf',
          identityDocName: 'cni_moussa_traore.jpg',
          idVerified: true,
          isApproved: true,
          driverId: 'DRV-B39K-X9'
        } : undefined
      };
      onRegisterUser(existing);
    }
    
    if (existing.isBanned) {
      setError("Ce compte a été suspendu par l'administration.");
      return;
    }

    setSuccessMsg(\`Connexion Mode Demo : \${demo.name}\`);
    setTimeout(() => {
      onLoginSuccess(existing!);
      onClose();
    }, 800);
  };`;

const newDemo = `  const handleDemoLogin = async (demo: typeof DEMO_ACCOUNTS[0]) => {
    try {
      const resUser = await AuthService.login({
        email: demo.email,
        password: 'password123'
      });
      setSuccessMsg(\`Connexion Mode Demo : \${resUser.name}\`);
      setTimeout(() => {
        onLoginSuccess(resUser);
        onClose();
      }, 800);
    } catch (err: any) {
      setError("Erreur Demo: assurez-vous que les comptes seedés existent ou réinitialisez la BD.");
    }
  };`;

code = code.replace(oldLogin, newLogin);
code = code.replace(oldDemo, newDemo);

fs.writeFileSync('src/components/AuthPanel.tsx', code);
