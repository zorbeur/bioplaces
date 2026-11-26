import { Product } from '../types';

export const LOCAL_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    name: 'Attiéké Frais Garba Premium',
    category: 'Épicerie & Céréales',
    price: 1500,
    unit: 'sac (~2 kg)',
    producer: 'Coopérative Féminine de Dabou',
    productionPlace: 'Dabou (à 15km)',
    imageUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1566385101042-1a010c129fae?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1515023115689-589c33041d3c?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Attiéké de manioc de premier choix, roulé à la main, texture ultra-légère et moelleuse. Parfait pour accompagner vos poissons grillés du soir.',
    stock: 40,
    rating: 4.9
  },
  {
    id: 'prod-2',
    name: 'Gombo Frais Royal (Calibre A)',
    category: 'Maraîchage & Légumes',
    price: 1000,
    unit: 'kg',
    producer: 'Fermes Maraîchères de Bingerville',
    productionPlace: 'Bingerville (à 12km)',
    imageUrl: 'https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1595855759920-86582396756a?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Jeunes gombos fins, tendres et cassants récoltés à l\'aube, parfaits pour vos sauces onctueuses et vos plats mijotés de saison.',
    stock: 50,
    rating: 4.8
  },
  {
    id: 'prod-3',
    name: 'Beurre de Karité Brut Filtré',
    category: 'Artisanat & Terroir',
    price: 3500,
    unit: 'pot (500g)',
    producer: 'Groupement Coopératif de Korhogo',
    productionPlace: 'Korhogo (à 350km)',
    imageUrl: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1512290923902-8a9f81dc236c?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Beurre de karité 100% naturel récolté de manière éco-responsable, pressé à froid artisanalement. Idéal pour hydrater en profondeur la peau et les cheveux.',
    stock: 30,
    rating: 5.0
  },
  {
    id: 'prod-4',
    name: 'Fleurs de Bissap Rouge d\'Hibiscus',
    category: 'Épices & Infusions',
    price: 2000,
    unit: 'sachet (500g)',
    producer: 'GIE Productrices Unies du Djolof',
    productionPlace: 'Djolof (à 180km)',
    imageUrl: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1509358271058-acd22cc93898?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Calices d\'hibiscus sabdariffa séchés naturellement sous le soleil du Sahel. Offre une infusion à la robe grenat profonde et aux vertus tonifiantes.',
    stock: 45,
    rating: 4.9
  },
  {
    id: 'prod-5',
    name: 'Mangues Séchées Amélie Moelleuses',
    category: 'Fruits Tropicaux',
    price: 3000,
    unit: 'sachet (250g)',
    producer: 'Vergers Fruitiers Solidaires de Banfora',
    productionPlace: 'Banfora (à 450km)',
    imageUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1553118211-14e41304dd21?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Tranches de mangues mûries de variété Amélie, séchées délicatement sans ajout de sucres ni aucun additif. Un snack sain et énergétique unique.',
    stock: 25,
    rating: 4.8
  },
  {
    id: 'prod-6',
    name: 'Miel Sauvage Crémeux d\'Oku',
    category: 'Artisanat & Terroir',
    price: 6500,
    unit: 'pot (500g)',
    producer: 'Apiculteurs des Hauts-Plateaux d\'Oku',
    productionPlace: 'Oku (à 520km)',
    imageUrl: 'https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1506976785307-8732e854ad03?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1471193945509-9ad0617afabf?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Miel blanc certifié d\'Indication Géographique Protégée (IGP) aux notes fraîches et complexes, issu d\'arbres endémiques de la forêt de montagne.',
    stock: 15,
    rating: 5.0
  },
  {
    id: 'prod-7',
    name: 'Régime de Plantains Verts à Mûrs',
    category: 'Maraîchage & Légumes',
    price: 2500,
    unit: 'régime (~6 kg)',
    producer: 'Amis Maraîchers Agboville',
    productionPlace: 'Agboville (à 45km)',
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1566385101042-1a010c129fae?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Régime de bananes plantains saines et dures, prêtes à mûrir ou à frire immédiatement pour concevoir vos légendaires Alloco dorés.',
    stock: 20,
    rating: 4.7
  },
  {
    id: 'prod-8',
    name: 'Feuilles de Kinkeliba Impérial',
    category: 'Épices & Infusions',
    price: 1805,
    unit: 'paquet (300g)',
    producer: 'Herboristerie Traditionnelle des Savanes',
    productionPlace: 'Fada N\'gourma (à 210km)',
    imageUrl: 'https://images.unsplash.com/photo-1486299267070-83823f5448dd?auto=format&fit=crop&q=80&w=400',
    images: [
      'https://images.unsplash.com/photo-1486299267070-83823f5448dd?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&q=80&w=400',
      'https://images.unsplash.com/photo-1509358271058-acd22cc93898?auto=format&fit=crop&q=80&w=400'
    ],
    description: 'Feuilles saines entières triées à la main. Le Kinkeliba est l\'infusion sacrée de l\'Afrique de l\'Ouest pour purifier l\'organisme à jeun.',
    stock: 35,
    rating: 4.6
  }
];

export const CATEGORIES = [
  'Tous',
  'Maraîchage & Légumes',
  'Fruits Tropicaux',
  'Épicerie & Céréales',
  'Épices & Infusions',
  'Artisanat & Terroir'
];
