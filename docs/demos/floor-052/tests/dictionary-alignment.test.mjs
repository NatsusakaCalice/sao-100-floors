import test from "node:test";
import assert from "node:assert/strict";
import {COMMON_BUNDLES} from "../../../shared/i18n/common.mjs";
import {SOURCE_TERMS} from "../js/lang-dictionary.js";
import {bundles,matches} from "../js/lang-guide.mjs";
import dict from "../js/lang-en.js";
test("N05 official common + published floor terms agree in game and guide",()=>{
 const common=Object.entries(COMMON_BUNDLES["zh-Hant"]).filter(([id])=>COMMON_BUNDLES.en[id]);assert.ok(common.length>=50);
 let n=0;
 for(const [id,zh] of common){assert.equal(dict[zh],COMMON_BUNDLES.en[id],id);assert.equal(bundles.en[id],COMMON_BUNDLES.en[id]);n++}
 for(const [id,row] of Object.entries(SOURCE_TERMS)){assert.equal(bundles["zh-Hant"][id],row["zh-Hant"]);if(row.en){assert.equal(dict[row["zh-Hant"]],row.en,id);assert.equal(bundles.en[id],row.en);n++}if(!row.ja)assert.equal(bundles.ja[id],undefined)}
 assert.ok(n>=63);assert.equal(dict["少一袋的冬天"],"One Sack Short of Winter");
 assert.ok(matches("floor052.place.amber-stores","金穂の外倉"));assert.ok(matches("canon.term.teleport-gate","転移門"));
 assert.ok(matches("quest-f052-one-sack-short","One Sack Short"));
});
