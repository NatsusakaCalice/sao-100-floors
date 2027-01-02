import test from "node:test";
import assert from "node:assert/strict";
import {COMMON_BUNDLES} from "../../../shared/i18n/common.mjs";
import {FLOOR_TERMS,dictionaryEnglish} from "../js/lang-dictionary.js";
import dict from "../js/lang-en.js";
test("all published EN common and floor terms use official vocabulary",()=>{
 const common=Object.entries(COMMON_BUNDLES["zh-Hant"]).filter(([k])=>COMMON_BUNDLES.en[k]);
 assert.ok(common.length>=50);
 for(const [id,zh] of common)assert.equal(dict[zh],COMMON_BUNDLES.en[id],id);
 assert.equal(Object.keys(FLOOR_TERMS).length,26);
 for(const [id,row] of Object.entries(FLOOR_TERMS)){assert.ok(row["zh-Hant"],id);if(row.en)assert.equal(dict[row["zh-Hant"]],row.en,id)}
 assert.equal(dict["角色"],"Character");assert.equal(dict["畫質"],"Graphics quality");assert.equal(dict["轉移門"],"Teleport Gate");assert.equal(dict["第三渡隊的旗"],"Banner of the Third Crossing");
 assert.equal(dictionaryEnglish["守層 Boss"],"Floor Boss");
});
