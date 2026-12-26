Nautra 0.9.1 (https://github.com/nautrahq/nautra, Apache-2.0), the browser build its playground uses.

`nautra.mjs` is changed here: `publish` and `open(port)` let the page connect to a port the
guest listens on (`net_listen`, `net_accept`, `net_peer` and `net_shut` were stubs), and `workdir` sets the
directory the command starts in, and `translated` hears of each batch of arm64 code made into WebAssembly. The other files are as published.
