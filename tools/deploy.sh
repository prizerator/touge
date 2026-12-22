#!/bin/sh
# Publish committed public/ to gh-pages. Every version lives in its own folder, so browsers never mix old and new files.
set -e
cd "$(git rev-parse --show-toplevel)"; export TZ=UTC
T=$(git rev-parse HEAD:public); V=v/$(echo "$T" | cut -c1-8)
OLD=$(git show gh-pages:index.html | sed -n 's/.*<base href="\([^"]*\)\/">.*/\1/p')
[ "$OLD" = "$V" ] && { echo "already published: $V"; exit 0; }
export GIT_INDEX_FILE="$(git rev-parse --absolute-git-dir)/deploy-index"; rm -f "$GIT_INDEX_FILE"
git read-tree --prefix="$V/" "$T"
# keep the previous version: a page opened just before the update still needs its files
if [ -n "$OLD" ]; then git read-tree --prefix="$OLD/" "gh-pages:$OLD"; fi
I=$(git show HEAD:public/index.html | sed "s#<head>#<head><base href=\"$V/\">#" | git hash-object -w --stdin)
git update-index --add --cacheinfo "100644,$I,index.html"
git update-index --add --cacheinfo "100644,$(printf '' | git hash-object -w --stdin),.nojekyll"
C=$(printf 'Publish %s\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\n' "$V" | git commit-tree "$(git write-tree)" -p gh-pages)
rm -f "$GIT_INDEX_FILE"; unset GIT_INDEX_FILE
git update-ref refs/heads/gh-pages "$C"; git push -q origin HEAD gh-pages; echo "published $V"
