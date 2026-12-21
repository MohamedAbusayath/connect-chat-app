const {
    connectRabbitMQ,
    closeRabbitMQ,
} = require("./config/rabbitmq");

async function testRabbitMQ() {
    try {
        const first = await connectRabbitMQ();
        const second = await connectRabbitMQ();

        console.log(
            "Publisher channel exists:",
            Boolean(first.publisherChannel)
        );

        console.log(
            "Consumer channel exists:",
            Boolean(first.consumerChannel)
        );

        await closeRabbitMQ();

    } catch (error) {
        console.error("RabbitMQ test failed:", error.message);
        process.exitCode = 1;
    }
}

testRabbitMQ();