CREATE TABLE reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place TEXT NOT NULL,
  device TEXT NOT NULL,
  net TEXT NOT NULL,
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  name TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '',
  hidden INTEGER NOT NULL DEFAULT 0,
  checked INTEGER NOT NULL DEFAULT 0,
  created TEXT NOT NULL,
  UNIQUE (place, device)
);
CREATE INDEX reviews_net ON reviews (net, place);

CREATE TABLE reports (
  review INTEGER NOT NULL,
  device TEXT NOT NULL,
  net TEXT NOT NULL,
  PRIMARY KEY (review, device),
  UNIQUE (review, net)
);
