import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// Merge a group of motionless, untextured plastic parts into one mesh per material.
export function bake(group: T.Group) {
  const parts = new Map<T.Material, T.Mesh[]>()
  for (const child of group.children)
    if (child instanceof T.Mesh && child.material instanceof T.MeshStandardMaterial) {
      const list = parts.get(child.material)
      if (list) list.push(child)
      else parts.set(child.material, [child])
    }
  for (const [material, meshes] of parts) {
    const geometries = meshes.map((mesh) => {
      mesh.updateMatrix()
      const copy = mesh.geometry.clone()
      copy.deleteAttribute('uv')
      const indexed = copy.index ? copy : mergeVertices(copy)
      return indexed.applyMatrix4(mesh.matrix)
    })
    group.remove(...meshes)
    for (const mesh of meshes) mesh.geometry.dispose()
    group.add(new T.Mesh(mergeGeometries(geometries), material))
  }
}
