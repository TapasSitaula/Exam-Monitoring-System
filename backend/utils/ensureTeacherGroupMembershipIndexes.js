import TeacherGroupMembership from "../models/teacherGroupMembershipModel.js";

const ensureTeacherGroupMembershipIndexes = async () => {
  const collection = TeacherGroupMembership.collection;
  const collectionExists = await collection.conn.db
    .listCollections({ name: collection.collectionName }, { nameOnly: true })
    .hasNext();

  if (collectionExists) {
    const indexes = await collection.indexes();
    const legacyInviteIndex = indexes.find(
      (index) =>
        index.key?.inviteCodeHash === 1 &&
        index.unique &&
        !index.sparse
    );
    if (legacyInviteIndex) {
      await collection.dropIndex(legacyInviteIndex.name);
    }
  }

  await TeacherGroupMembership.createIndexes();
};

export default ensureTeacherGroupMembershipIndexes;
