-- ISBN zoals op het boek gedrukt; leeg voor losse comics zonder ISBN.
ALTER TABLE "comic" ADD COLUMN "isbn" text NOT NULL DEFAULT '';
