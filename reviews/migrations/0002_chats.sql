-- Conversations with the burger bot that somebody chose to copy as a link.
CREATE TABLE chats (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  net TEXT NOT NULL,
  created TEXT NOT NULL
);
CREATE INDEX chats_net ON chats (net);
CREATE INDEX chats_created ON chats (created);
