import { configDotenv } from 'dotenv';
import { Product } from './src/Model/product.model.js';
import mongoose from 'mongoose';
import { faker } from '@faker-js/faker';

configDotenv({})

const categories = ['Kids', 'Men', 'Women'];

const names = [ 'Shirt', 'Jeans', 'Jacket', 'Sweater', 'Skirt', 'Coat'];

const imageMap = {
    Shirt: [
        'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1603252109303-2751441dd157?auto=format&fit=crop&w=900&q=80',
    ],
    Jeans: [
        'https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1582552938357-32b906df40cb?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1604176424472-9d8053cf0f3b?auto=format&fit=crop&w=900&q=80',
    ],
    Jacket: [
        'https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1548883354-94bcfe321cbb?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=80',
    ],
    Sweater: [
        'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=80',
    ],
    Skirt: [
        'https://images.unsplash.com/photo-1583496661160-fb5886a13d27?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1551232864-3f0890e580d9?auto=format&fit=crop&w=900&q=80',
    ],
    Coat: [
        'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1523398002811-999ca8dec234?auto=format&fit=crop&w=900&q=80',
        'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=900&q=80',
    ]
}

const generateProducts = (count) => {
    const products = [];
    for (let i = 0; i < count; i++) {
        const category = faker.helpers.arrayElement(categories);
        const name = faker.helpers.arrayElement(names);
        products.push({
            name,
            description:faker.commerce.productDescription(),
            price: Number(faker.commerce.price({ min: 10, max: 100, dec: 2 })),
            category: category,
            image: faker.helpers.arrayElement(imageMap[name] || []),
            isFeatured: false,
            createdAt: faker.date.past(),
        });
    }
    return products;

}

const seeDatabase = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URL)
        console.log(`Mongodb connected`)
       
        await Product.deleteMany({})
        console.log(`product deleted`)
        const products = generateProducts(10000);
        await Product.insertMany(products);
        console.log('Sucessfully added 10000 products');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding database:', error);
        process.exit(1);
    }
}

seeDatabase()
