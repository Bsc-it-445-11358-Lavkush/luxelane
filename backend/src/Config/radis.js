import { createClient } from 'redis'

// Upstash Redis REST API implementation
class UpstashRedis {
    constructor(url, token) {
        this.baseUrl = url.replace(/\/$/, ''); // Remove trailing slash
        this.token = token;
        this.isConnected = !!url && !!token;
    }

    async request(command, ...args) {
        if (!this.isConnected) {
            throw new Error('Upstash Redis not configured');
        }

        const body = JSON.stringify([command, ...args]);

        try {
            const response = await fetch(`${this.baseUrl}/pipeline`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json'
                },
                body: body
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            return data;
        } catch (error) {
            console.log(`Upstash Redis ${command} error: ${error.message}`);
            throw error;
        }
    }

    async get(key) {
        try {
            const result = await this.request('GET', key);
            return result[0]?.result || null;
        } catch (error) {
            return null;
        }
    }

    async set(key, value, options = {}) {
        try {
            const args = [key, value];
            if (options.ex) {
                args.push('EX', options.ex);
            }
            if (options.px) {
                args.push('PX', options.px);
            }
            const result = await this.request('SET', ...args);
            return result[0]?.result === 'OK';
        } catch (error) {
            return null;
        }
    }

    async del(keys) {
        try {
            const keyArray = Array.isArray(keys) ? keys : [keys];
            const result = await this.request('DEL', ...keyArray);
            return result[0]?.result || 0;
        } catch (error) {
            return null;
        }
    }

    async keys(pattern) {
        try {
            const result = await this.request('KEYS', pattern);
            return result[0]?.result || [];
        } catch (error) {
            return [];
        }
    }
}

// Local Redis TCP implementation
let redisClient = null;
let isConnected = false;
let isInitialized = false;

const initializeLocalRedis = () => {
    if (isInitialized) return;

    try {
        redisClient = createClient({
            url: process.env.UPSTASH_REDIS_REST_URL
        });

        redisClient.on('error', (err) => {
            if (isConnected) {
                console.log('⚠️  Local Redis connection error:', err.message);
                isConnected = false;
            }
        });

        redisClient.on('connect', () => {
            console.log('✅ Local Redis connected successfully!');
            isConnected = true;
        });

        redisClient.on('disconnect', () => {
            console.log('⚠️  Local Redis disconnected');
            isConnected = false;
        });

        isInitialized = true;
    } catch (error) {
        console.log('⚠️  Local Redis client creation failed:', error.message);
        redisClient = null;
    }
};

const createLocalRedisClient = async () => {
    if (redisClient && isConnected) return redisClient;

    try {
        if (!isInitialized) {
            initializeLocalRedis();
        }
        if (redisClient && !isConnected) {
            await redisClient.connect();
        }
        return redisClient;
    } catch (error) {
        console.log('⚠️  Local Redis connection failed:', error.message);
        return null;
    }
};

// Determine which Redis implementation to use
const getRedisImplementation = () => {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;

    // If URL looks like Upstash (https://) and token is provided, use Upstash
    if (url && url.startsWith('https://') && token) {
        console.log('Using Upstash Redis (REST API)');
        return new UpstashRedis(url, token);
    }

    // Otherwise, try local Redis
    if (url && url.startsWith('redis://')) {
        console.log('Using Local Redis (TCP)');
        initializeLocalRedis();
        return 'local';
    }

    // No Redis configured
    console.log('⚠️  Redis not configured, using mock implementation');
    return null;
};

// Initialize Redis
const redisType = getRedisImplementation();

// Wrapper functions
const redisWrapper = {
    async get(key) {
        if (redisType === 'local' && redisClient) {
            try {
                if (!isConnected) {
                    await redisClient.connect();
                }
                return await redisClient.get(key);
            } catch (error) {
                if (error.message.includes('ECONNREFUSED') || error.message.includes('ENOTFOUND')) {
                    return null;
                }
                console.log(`Local Redis get error: ${error.message}`);
                return null;
            }
        } else if (redisType instanceof UpstashRedis) {
            return await redisType.get(key);
        }
        return null;
    },

    async set(key, value, options = {}) {
        if (redisType === 'local' && redisClient) {
            try {
                if (!isConnected) {
                    await redisClient.connect();
                }
                return await redisClient.set(key, value, options);
            } catch (error) {
                if (error.message.includes('ECONNREFUSED') || error.message.includes('ENOTFOUND')) {
                    return null;
                }
                console.log(`Local Redis set error: ${error.message}`);
                return null;
            }
        } else if (redisType instanceof UpstashRedis) {
            return await redisType.set(key, value, options);
        }
        return null;
    },

    async del(keys) {
        if (redisType === 'local' && redisClient) {
            try {
                if (!isConnected) {
                    await redisClient.connect();
                }
                if (Array.isArray(keys)) {
                    return await redisClient.del(keys);
                } else {
                    return await redisClient.del([keys]);
                }
            } catch (error) {
                if (error.message.includes('ECONNREFUSED') || error.message.includes('ENOTFOUND')) {
                    return null;
                }
                console.log(`Local Redis del error: ${error.message}`);
                return null;
            }
        } else if (redisType instanceof UpstashRedis) {
            return await redisType.del(keys);
        }
        return null;
    },

    async keys(pattern) {
        if (redisType === 'local' && redisClient) {
            try {
                if (!isConnected) {
                    await redisClient.connect();
                }
                return await redisClient.keys(pattern);
            } catch (error) {
                if (error.message.includes('ECONNREFUSED') || error.message.includes('ENOTFOUND')) {
                    return [];
                }
                console.log(`Local Redis keys error: ${error.message}`);
                return [];
            }
        } else if (redisType instanceof UpstashRedis) {
            return await redisType.keys(pattern);
        }
        return [];
    }
};

// Fallback mock implementation
const mockRedis = {
    get: async () => null,
    set: async () => null,
    del: async () => null,
    keys: async () => []
};

// Export the appropriate implementation
export const redis = redisType ? redisWrapper : mockRedis;