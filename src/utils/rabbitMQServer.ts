import "../envConfig/env.js";
import amqp from "amqplib";


export const connectWithRetry = async () => {
    while (true) {
        try {
            if (!process.env.RABBITMQ_URL) {
                throw new Error("RABBITMQ is not defined");
            };
            console.log("Connecting rabbitMQ server....");
            const connection = await amqp.connect(process.env.RABBITMQ_URL);
            console.log("RabbitMQ connected!");
            return connection;
        } catch (err: unknown) {
            if (err instanceof Error) {
                console.log("Rabbitmq not ready. Retrying in 2s....", err);
                console.error("RABBITMQ-ERROR:", err);
            };
            await new Promise((retry) => setTimeout(retry, 2000));
        };
    }
};