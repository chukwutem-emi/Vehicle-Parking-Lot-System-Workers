import { sendMail } from "./utils/sendMail.js";
import { connectWithRetry } from "./utils/rabbitMQServer.js";


type Data = {
    deviceLabel : string;
    location    : string;
    uaString    : string;
    email       : string;
    userID?     : number;
    ip          : string;
};



export const loginConsumer = async () => {
    try {
        const connection = await connectWithRetry();
        const channel = await connection.createChannel();
        await channel.assertExchange(
            "auth.events",
            "topic",
            {
                durable: true
            }
        );
        const q = await channel.assertQueue(
            "auth.queue",
            {
                durable: true,
                arguments: {
                    "x-dead-letter-exchange": "",   // queue level configuration setting
                    "x-dead-letter-routing-key": "auth.queue.dlq"   // queue level configuration setting
                }
            },
        );

        await channel.assertQueue("auth.queue.dlq", {
            durable: true
        });

        await channel.assertQueue("auth.queue.retry", {
            durable: true,
            arguments: {
                "x-message-ttl": 5000,   // queue level configuration setting
                "x-dead-letter-exchange": "",  // queue level configuration setting
                "x-dead-letter-routing-key": "auth.queue"  // queue level configuration setting
            }
        })

        await channel.bindQueue(
            q.queue,
            "auth.events",
            "user.login"
        );

        // messages allowed to be send to consumer at once.
        channel.prefetch(10);

        channel.consume(q.queue, async (message) => {
            if (!message) return;

            let data: Data;

            try {
                data = JSON.parse(message.content.toString());

                await sendMail({
                    subject: "Login Detected!",
                    to: data.email,
                    html: `
                    <ul>
                    <h3>Login Details:</h3>
                    <li>Device: ${data.deviceLabel}</li>
                    <li>IP Address: ${data.ip}</li>
                    <li>Location: ${data.location}</li>
                    <li>UserAgent: ${data.uaString}</li>
                    <li>UserID: ${data.userID}</li>
                    <li>Please if this login did not originate from you, <br />then let us know by sending an email to chukwutememi@gmail.com. <br />Alternatively, you can call 07025347067 immediately.</li>
                    <li>Best regard! <br /> The team. </li>
                    </ul>
                    `
                });

                channel.ack(message);

            } catch (err) {
                console.error("Message processing failed:", err);
                const retry = (message.properties.headers?.["x-retry-count"] || 0);

                if (retry >= 3) {
                    console.log("Sending to dead letter queue...");
                    // negative acknowledgement
                    channel.nack(message, false, false);
                    console.log("Message sent to dead letter queue!");
                    return;
                };
                channel.sendToQueue("auth.queue.retry", message.content, {
                    headers: {
                        "x-retry-count": retry + 1
                    }
                });

                channel.ack(message);
            };
        });
    } catch (err) {
        console.error("Something went wrong:", err);
    };
};
