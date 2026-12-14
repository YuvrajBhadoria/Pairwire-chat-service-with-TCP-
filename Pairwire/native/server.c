
#include <sys/socket.h>
#include <netinet/in.h>
#include <stdio.h>
#include <unistd.h>
#include <stdlib.h>
#include <string.h>
#include <poll.h>

#define PORT 1234
#define BUFFER_SIZE 1024

static void die(const char *msg) {
    perror(msg);
    exit(EXIT_FAILURE);
}

int main(void) {

    // 1. Create socket
    int fd = socket(AF_INET, SOCK_STREAM, 0);

    if (fd < 0)
        die("socket()");

    // 2. Set socket options
    int val = 1;

    if (setsockopt(fd, SOL_SOCKET, SO_REUSEADDR,
                   &val, sizeof(val)) < 0)
        die("setsockopt()");

    // 3. Bind socket
    struct sockaddr_in addr = {0};

    addr.sin_family = AF_INET;
    addr.sin_port = htons(PORT);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

    if (bind(fd, (struct sockaddr *)&addr,
             sizeof(addr)) < 0)
        die("bind()");

    // 4. Listen
    if (listen(fd, SOMAXCONN) < 0)
        die("listen()");

    printf("Server listening on port %d...\n", PORT);
    fflush(stdout);

    // 5. Accept first client
    int client1 = accept(fd, NULL, NULL);

    if (client1 < 0)
        die("accept()");

    printf("Client 1 connected\n");

    // 6. Accept second client
    int client2 = accept(fd, NULL, NULL);

    if (client2 < 0)
        die("accept()");

    printf("Client 2 connected\n");
    printf("Chat started!\n");

    // 7. Configure poll
    struct pollfd clients[2] = {
        { .fd = client1, .events = POLLIN },
        { .fd = client2, .events = POLLIN }
    };

    char buffer[BUFFER_SIZE];

    // 8. Message relay loop
    while (1) {

        int ready = poll(clients, 2, -1);

        if (ready < 0)
            die("poll()");

        for (int i = 0; i < 2; i++) {

            if (clients[i].revents &
                (POLLIN | POLLHUP | POLLERR)) {

                ssize_t n = read(
                    clients[i].fd,
                    buffer,
                    sizeof(buffer)
                );

                if (n <= 0) {
                    printf("Client %d disconnected\n", i + 1);

                    close(client1);
                    close(client2);
                    close(fd);

                    return 0;
                }

                printf("Client %d: ", i + 1);
                fwrite(buffer, 1, n, stdout);
                fflush(stdout);

                // Find the other client
                int other = 1 - i;

                // Forward all received bytes
                ssize_t sent = 0;

                while (sent < n) {
                    ssize_t bytes = send(
                        clients[other].fd,
                        buffer + sent,
                        n - sent,
                        MSG_NOSIGNAL
                    );

                    if (bytes <= 0)
                        die("send()");

                    sent += bytes;
                }
            }
        }
    }
}

