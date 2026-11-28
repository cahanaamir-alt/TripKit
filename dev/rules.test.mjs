/* Checks firestore.rules against the Firestore emulator.  Run with: npm run test:rules */
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, arrayUnion, arrayRemove, collection, query, where, getDocs } from "firebase/firestore";

const env = await initializeTestEnvironment({ projectId: "demo-tripkit", firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8085 } });
const as = (uid, email) => env.authenticatedContext(uid, { email }).firestore();
const owner = as("u1", "owner@x.com"), editor = as("u2", "editor@x.com"), viewer = as("u3", "viewer@x.com"), stranger = as("u4", "stranger@x.com"), joiner = as("u5", "joiner@x.com");
const trip = { name: "T", ownerUid: "u1", ownerEmail: "owner@x.com", memberEmails: ["owner@x.com"], gear: [] };

let pass = 0, fail = 0;
const t = async (name, p) => { try { await p; pass++; console.log("  ok   " + name); } catch (e) { fail++; console.log("  FAIL " + name + " — " + (e.message || e).split("\n")[0]); } };
const seed = extra => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), "trips/t1"), { ...trip, ...extra }));

await env.clearFirestore();
await t("owner creates own trip", assertSucceeds(setDoc(doc(owner, "trips/t0"), trip)));
await t("cannot create a trip owned by someone else", assertFails(setDoc(doc(stranger, "trips/tx"), trip)));
await t("cannot create a trip with extra members pre-added", assertFails(setDoc(doc(stranger, "trips/ty"), { ...trip, ownerUid: "u4", memberEmails: ["stranger@x.com", "owner@x.com"] })));

await seed({ memberEmails: ["owner@x.com", "editor@x.com", "viewer@x.com"], viewerEmails: ["viewer@x.com"] });
await t("member reads", assertSucceeds(getDoc(doc(editor, "trips/t1"))));
await t("viewer reads", assertSucceeds(getDoc(doc(viewer, "trips/t1"))));
await t("stranger cannot read", assertFails(getDoc(doc(stranger, "trips/t1"))));
await t("member lists own trips", assertSucceeds(getDocs(query(collection(editor, "trips"), where("memberEmails", "array-contains", "editor@x.com")))));
await t("cannot list someone else's trips", assertFails(getDocs(query(collection(stranger, "trips"), where("memberEmails", "array-contains", "owner@x.com")))));
await t("editor edits content", assertSucceeds(updateDoc(doc(editor, "trips/t1"), { gear: [{ id: "g" }], name: "T2" })));
await t("viewer cannot edit content", assertFails(updateDoc(doc(viewer, "trips/t1"), { name: "hacked" })));
await t("stranger cannot edit", assertFails(updateDoc(doc(stranger, "trips/t1"), { name: "hacked" })));
await t("editor cannot add members", assertFails(updateDoc(doc(editor, "trips/t1"), { memberEmails: arrayUnion("stranger@x.com") })));
await t("editor cannot create an invite link", assertFails(updateDoc(doc(editor, "trips/t1"), { shareToken: "abc", linkRole: "edit" })));
await t("viewer cannot promote themself", assertFails(updateDoc(doc(viewer, "trips/t1"), { viewerEmails: arrayRemove("viewer@x.com") })));
await t("editor cannot take ownership", assertFails(updateDoc(doc(editor, "trips/t1"), { ownerUid: "u2" })));
await t("editor cannot delete", assertFails(deleteDoc(doc(editor, "trips/t1"))));
await t("owner shares by email (view only)", assertSucceeds(updateDoc(doc(owner, "trips/t1"), { memberEmails: arrayUnion("new@x.com"), viewerEmails: arrayUnion("new@x.com") })));
await t("owner cannot remove themself", assertFails(updateDoc(doc(owner, "trips/t1"), { memberEmails: arrayRemove("owner@x.com") })));

await t("editor leaves", assertSucceeds(updateDoc(doc(editor, "trips/t1"), { memberEmails: arrayRemove("editor@x.com"), viewerEmails: arrayRemove("editor@x.com") })));
await t("after leaving, cannot read", assertFails(getDoc(doc(editor, "trips/t1"))));
await t("viewer leaves", assertSucceeds(updateDoc(doc(viewer, "trips/t1"), { memberEmails: arrayRemove("viewer@x.com"), viewerEmails: arrayRemove("viewer@x.com") })));
await seed({ memberEmails: ["owner@x.com", "editor@x.com", "viewer@x.com"], viewerEmails: ["viewer@x.com"] });
await t("leaving cannot remove someone else too", assertFails(updateDoc(doc(viewer, "trips/t1"), { memberEmails: ["owner@x.com"], viewerEmails: [] })));

await t("no link: joining refused", assertFails(updateDoc(doc(joiner, "trips/t1"), { memberEmails: arrayUnion("joiner@x.com"), joinProof: "" })));
await t("owner creates a view link", assertSucceeds(updateDoc(doc(owner, "trips/t1"), { shareToken: "secret", linkRole: "view" })));
await t("wrong token: joining refused", assertFails(updateDoc(doc(joiner, "trips/t1"), { memberEmails: arrayUnion("joiner@x.com"), viewerEmails: arrayUnion("joiner@x.com"), joinProof: "guess" })));
await t("view link: cannot join as editor", assertFails(updateDoc(doc(joiner, "trips/t1"), { memberEmails: arrayUnion("joiner@x.com"), joinProof: "secret" })));
await t("view link: cannot change content while joining", assertFails(updateDoc(doc(joiner, "trips/t1"), { memberEmails: arrayUnion("joiner@x.com"), viewerEmails: arrayUnion("joiner@x.com"), joinProof: "secret", name: "x" })));
await t("view link: joins as viewer", assertSucceeds(updateDoc(doc(joiner, "trips/t1"), { memberEmails: arrayUnion("joiner@x.com"), viewerEmails: arrayUnion("joiner@x.com"), joinProof: "secret" })));
await t("joined viewer reads", assertSucceeds(getDoc(doc(joiner, "trips/t1"))));
await t("joined viewer cannot edit", assertFails(updateDoc(doc(joiner, "trips/t1"), { name: "x" })));
await t("owner switches to an edit link", assertSucceeds(updateDoc(doc(owner, "trips/t1"), { shareToken: "secret2", linkRole: "edit" })));
await t("edit link: joins as editor", assertSucceeds(updateDoc(doc(stranger, "trips/t1"), { memberEmails: arrayUnion("stranger@x.com"), joinProof: "secret2" })));
await t("joined editor edits", assertSucceeds(updateDoc(doc(stranger, "trips/t1"), { name: "edited" })));
await t("owner revokes the link", assertSucceeds(updateDoc(doc(owner, "trips/t1"), { shareToken: "" })));
await t("revoked link: joining refused", assertFails(updateDoc(doc(as("u9", "late@x.com"), "trips/t1"), { memberEmails: arrayUnion("late@x.com"), joinProof: "" })));
await t("owner deletes", assertSucceeds(deleteDoc(doc(owner, "trips/t1"))));

await t("user writes own gear template", assertSucceeds(setDoc(doc(owner, "users/u1/gearTemplates/a"), { name: "x" })));
await t("user writes own group", assertSucceeds(setDoc(doc(owner, "users/u1/groups/a"), { name: "x" })));
await t("cannot read another user's data", assertFails(getDoc(doc(stranger, "users/u1/groups/a"))));
await t("signed-out user reads nothing", assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "trips/t0"))));

await env.cleanup();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
