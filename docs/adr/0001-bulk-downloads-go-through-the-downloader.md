# 1. Bulk downloads go through the Downloader

## Context

Visitors want to download a whole collection, all the audio in a collection, or a handful of
objects. Doing that well means choosing files across many objects by type, checking access for
each, building a large zip and delivering it to the visitor, usually by email.

The CrateWorks Downloader already does all of this against any RO-Crate API, and the sites that
run Oni run one.

## Decision

Oni doesn't build zips. When `ui.downloader.url` is set, every collection and object page has a
Downloads card linking to the Downloader's root with the entity's id as `id`. The Downloader
handles sign-in, access, file selection and delivery.

Oni keeps the downloads that need no selection or packaging: a single file from its file page,
and a single RO-Crate from "Retrieve metadata".

## Consequences

- Oni needs no non-standard API extension for downloads, so it works with any RO-Crate API.
- A site without a Downloader offers no bulk download.
- Bulk-download features (file-type filters, selection, archive formats) belong in the
  Downloader, not Oni.
- Oni links only to the Downloader's root with `id`, so the Downloader must keep that entry point
  stable and carry `id` through its sign-in.
