import { connectWithRetry } from "./utils/rabbitMQServer.js";



const BATCH_SIZE = 10;
const REPLAY_DELAY_MS = 1000;

export const startDLQReplayService = async () => {
    const connection = await connectWithRetry();

    const channel = await connection.createChannel();

    await channel.assertQueue("auth.queue.dlq", {durable: true});
    await channel.assertQueue("auth.queue", {durable: true});

    console.log("DLQ replay started.");

    const replayBatch = async () => {
        let count = 0;

        while (count < BATCH_SIZE) {
            const msg = await channel.get("auth.queue.dlq", {noAck: false});

            if (!msg) break;

            try {
                const content = msg.content.toString();

                console.log("Replaying message..", msg);

                channel.sendToQueue(
                    "auth.queue",
                    Buffer.from(content),
                    {
                        persistent: true,
                        headers: {
                            "x-replayed": true,
                            "x-replayed_at": new Date().toISOString()
                        }
                    }
                );

                channel.ack(msg);
                count++;

                await new Promise((response) => setTimeout(response, REPLAY_DELAY_MS));
                
            } catch (err) {
                console.log("Replay failed, returning to DLQ:", err);

                channel.nack(msg, false, true);
            }
        }
    };
    setInterval(() => {
        replayBatch().catch(console.error)
    }, 30000);
};