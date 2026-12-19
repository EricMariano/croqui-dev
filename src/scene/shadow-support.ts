

export const softShadowsWork = (): boolean => {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return true
  try {
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const p = gl.createProgram()!
    gl.attachShader(p, shader(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=8.;}'))
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER,
      '#version 300 es\nprecision highp float;precision highp sampler2DShadow;uniform sampler2DShadow d;out vec4 c;void main(){c=vec4(texture(d,vec3(.5,.5,.5)),texture(d,vec3(.5,.5,.95)),0.,1.);}'))
    gl.linkProgram(p)
    gl.useProgram(p)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, new Uint32Array([0xcccccccc]))
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    ]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.canvas.width = gl.canvas.height = 4
    gl.viewport(0, 0, 4, 4)
    gl.drawArrays(gl.POINTS, 0, 1)
    const px = new Uint8Array(4)
    gl.readPixels(2, 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    return px[0] > 200 && px[1] < 60
  } catch {
    return true
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
