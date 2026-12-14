CC = cc
CFLAGS = -std=c11 -O2 -Wall -Wextra -Wpedantic
all: bin/server bin/client1 bin/client2
bin/%: native/%.c
	@mkdir -p bin
	$(CC) $(CFLAGS) $< -o $@
.PHONY: all
