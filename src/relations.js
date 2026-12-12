export function dependentCourses(model,id){
 return model.courses.filter(course=>course.clauses.some(clause=>clause.ids.includes(id)));
}
