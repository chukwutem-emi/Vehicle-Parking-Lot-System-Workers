import { loginConsumer } from "../loginConsumerService.js";
import { startDLQReplayService } from "../loginReplayService.js";



const rabbitMQWorker = async () => {
    try {
        await loginConsumer();
        await startDLQReplayService();
        console.log("RabbitMQ server running..")
    } catch (err) {
        console.error("Worker startup failed:", err);
    }
};

rabbitMQWorker();