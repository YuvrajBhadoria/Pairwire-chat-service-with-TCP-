
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <stdio.h>
#include <unistd.h>
#include <stdlib.h>
#include <poll.h>

#define PORT 1234
#define BUFFER_SIZE 1024

static void die(const char *msg) {
    perror(msg);
    exit(EXIT_FAILURE);
}

int main(void) {

    // Create socket
    int fd = socket(AF_INET, SOCK_STREAM, 0);

    if (fd < 0)
        die("socket()");

    // Server address
    struct sockaddr_in addr = {0};

    addr.sin_family = AF_INET;
    addr.sin_port = htons(PORT);

    if (inet_pton(AF_INET, "127.0.0.1",
                  &addr.sin_addr) != 1) {
        fprintf(stderr, "Invalid IP address\n");
        return EXIT_FAILURE;
    }

    // Connect to server
    if (connect(fd, (struct sockaddr *)&addr,
                sizeof(addr)) < 0)
        die("connect()");

    printf("Client 1 connected to server!\n");
    printf("Type a message and press Enter.\n");

    struct pollfd fds[2] = {
        { .fd = STDIN_FILENO, .events = POLLIN },
        { .fd = fd, .events = POLLIN }
    };

    char buffer[BUFFER_SIZE];

    while (1) {

        if (poll(fds, 2, -1) < 0)
            die("poll()");

        // Keyboard input
        if (fds[0].revents & (POLLIN | POLLHUP)) {

            ssize_t n = read(
                STDIN_FILENO,
                buffer,
                sizeof(buffer)
            );

            if (n <= 0)
                break;

            ssize_t sent = 0;

            while (sent < n) {
                ssize_t bytes = send(
                    fd,
                    buffer + sent,
                    n - sent,
                    MSG_NOSIGNAL
                );

                if (bytes <= 0)
                    die("send()");

                sent += bytes;
            }
        }

        // Incoming message from server
        if (fds[1].revents &
            (POLLIN | POLLHUP | POLLERR)) {

            ssize_t n = read(fd, buffer, sizeof(buffer));

            if (n <= 0) {
                printf("Disconnected from server\n");
                break;
            }

            printf("Client 2: ");
            fwrite(buffer, 1, n, stdout);
            fflush(stdout);
        }
    }

    close(fd);
    return 0;
}

