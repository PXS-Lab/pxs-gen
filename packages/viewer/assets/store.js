export function createRevisionStore(apply) {
  let appliedRevision = 0;
  return {
    apply(push) {
      if (push.revision <= appliedRevision) return false;
      appliedRevision = push.revision;
      apply(push);
      return true;
    },
    get revision() {
      return appliedRevision;
    },
  };
}
