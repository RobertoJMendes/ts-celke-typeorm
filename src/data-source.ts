import "reflect-metadata"
import { DataSource } from "typeorm"
import { User } from "./entity/user.js"

export const AppDataSource = new DataSource({
    type: "mysql",
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5002,
    username: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "654321",
    database: process.env.DB_NAME || "typ",
    synchronize: true,
    logging: false,
    entities: [User],
    subscribers: [],
    migrations: ["dist/migration/*.js"],
})
