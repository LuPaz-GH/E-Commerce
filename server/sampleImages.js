// Fotos de los productos de ejemplo, de Unsplash (https://unsplash.com/license: uso libre, también comercial).
// Reemplazalas por fotos propias de tus productos desde el panel de administración.
const unsplash = (...ids) => ids.map((id) => `https://images.unsplash.com/${id}?w=1000&h=750&fit=crop&q=80&auto=format`)

export const sampleImages = {
  headphones: unsplash('photo-1793270714293-77fefd2e10f3'),
  smartwatch: unsplash('photo-1715418635878-7881e87a8cce', 'photo-1722152909289-89d345b9c9a0'),
  speaker: unsplash('photo-1518671678551-911467efe539'),
  tshirt: unsplash('photo-1581655353564-df123a1eb820', 'photo-1521572163474-6864f9cf17ab'),
  jacket: unsplash('photo-1500688130655-0320567f09a9', 'photo-1775946477600-3616edfc6c26'),
  sneakers: unsplash('photo-1541908328660-db3f2c9ee652', 'photo-1422728221357-57980993ea99', 'photo-1572380034678-c4d9b1039751'),
  mug: unsplash('photo-1621267860478-dbdd589372db', 'photo-1514432324607-a09d9b4aefdd'),
  lamp: unsplash('photo-1523380262778-076eb862d38f', 'photo-1524820801657-fd59673fbb05'),
  pillows: unsplash('photo-1531877025030-f7696a50770f', 'photo-1502666481821-6178391d4339'),
  backpack: unsplash('photo-1462043103994-3eb31d19a057', 'photo-1541397436527-c5d6df584ce1'),
  sunglasses: unsplash('photo-1523884156331-22cc4f5df98d', 'photo-1610136649349-0f646f318053'),
  wallet: unsplash('photo-1675582122314-cabef1d757ec'),
}

// Ofertas de ejemplo: nombre del producto -> [precio actual, precio anterior].
export const sampleOffers = {
  'Auriculares Inalámbricos': [45999, 57499],
  'Reloj Inteligente': [89999, 119999],
  'Zapatillas Urbanas': [74999, 89999],
  'Mochila Urbana': [38999, 45999],
  'Anteojos de Sol': [24999, 34999],
}
