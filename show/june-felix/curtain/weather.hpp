#pragma once
#include "../camera.hpp"

namespace jf::curtain {
// Sky volume in kilometres, with a 12 km horizontal period. The
// density and optical depth fields persist over all the frames of
// the take. Shear the wind by altitude when sampling the lit volume.
struct Weather {
    id<MTLTexture> cells,climate,sky;
    id<MTLComputePipelineState> integrate;
    Params center{};
    template<class Renderer>
    void scatter(Renderer& film,id<MTLCommandBuffer> cmd){
        auto volume=[&](size_t w,size_t h,size_t d,MTLPixelFormat fmt){
            auto spec=[MTLTextureDescriptor new];
            spec.textureType=MTLTextureType3D;
            spec.pixelFormat=fmt;
            spec.width=w;spec.height=h;spec.depth=d;
            spec.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
            spec.storageMode=MTLStorageModePrivate;
            auto result=[film.device newTextureWithDescriptor:spec];
            check(result,nil);return result;
        };
        auto stage=[&](NSString* name,id<MTLTexture> dst,id<MTLTexture> src=nil){
            auto enc=[cmd computeCommandEncoder];
            [enc setComputePipelineState:film.kernel(name)];
            [enc setTexture:dst atIndex:0];
            if(src)[enc setTexture:src atIndex:1];
            [enc dispatchThreads:MTLSizeMake(dst.width,dst.height,dst.depth)
                 threadsPerThreadgroup:MTLSizeMake(8,8,2)];
            [enc endEncoding];
        };
        cells=volume(96,96,96,MTLPixelFormatRGBA8Unorm);
        stage(@"condensation",cells);
        constexpr int n=512,h=96;
        auto density=volume(n,n,h,MTLPixelFormatR16Float);
        stage(@"cloudField",density,cells);
        climate=volume(n,n,h,film.hdr);
        stage(@"cloudLight",climate,density);
        integrate=film.kernel(@"cloudPicture");
        // Overscan the film gate for the outer shutter samples,
        // including the pan around the edge of the nearest roof.
        sky=film.surface((film.w*111+99)/100,(film.h*111+99)/100,film.hdr,true);
    }
    template<class Renderer>
    void develop(Renderer& film,id<MTLCommandBuffer> cmd,const Params& lens){
        center=lens;
        // Cross-fade before the roof clears. The rise may move with the
        // edit, so use the lens height instead of a cue in seconds.
        // A custom harbour lens can also sit at water level.
        center.motion.w=std::max({ss(2010,3200,lens.eye.y),ss(-27400,-34600,lens.eye.z),
                                  ss(34000,38710,fabsf(lens.eye.x))});
        if(center.motion.w<=0)return;
        if(!climate)scatter(film,cmd);
        auto enc=[cmd computeCommandEncoder];
        [enc setComputePipelineState:integrate];
        [enc setTexture:sky atIndex:0];[enc setTexture:climate atIndex:1];
        [enc setTexture:cells atIndex:2];
        [enc setBytes:&center length:sizeof(center) atIndex:0];
        [enc dispatchThreads:MTLSizeMake(sky.width,sky.height,1)
             threadsPerThreadgroup:MTLSizeMake(16,8,1)];
        [enc endEncoding];
    }
    void bind(id<MTLRenderCommandEncoder> enc,id<MTLTexture> fallback){
        [enc setFragmentTexture:sky?:fallback atIndex:12];
        [enc setFragmentBytes:&center length:sizeof(center) atIndex:8];
    }
};
} // namespace jf::curtain
